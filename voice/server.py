"""Del's voice interview: the server behind the orb page (static/).

Ported from Delta Drills' voice mode (backend/app/concept_tutor/speech.py and
speech_router.py, as of PR #28 "Audio only: push-to-talk ..."), cut down to an
interview: Del asks a scripted question aloud, the applicant answers aloud,
the answer is transcribed and kept, Del asks the next one.

    POST /api/voice/session[?fresh=1]  → snapshot       my sitting (signed in: the latest one
                                                        unless fresh=1; else always a new one)
    GET  /api/voice/session?sid=       → snapshot       where a sitting is
    GET  /api/voice/say?sid=&m=        audio            Del says message m: "intro", "outro",
                                                        or a question id (never one ahead)
    GET  /api/voice/line?k=            audio            a fixed line: again / trouble / busy / ackN
    POST /api/voice/answer?sid=&q=     {heard, ack, ...snapshot}
         (multipart file "audio")                       the spoken answer to the open question

    snapshot = {sid, phase: "question" | "done", q: <open question id or null>, n, total}

Rules kept from Delta Drills:
* The page never sends text to be spoken and never receives the questions or
  the transcript as text. It asks for audio by id; the server owns the words.
* The sitting is an append-only JSONL log (data/sessions/<sid>.jsonl); where
  it stands is replayed from the log, never stored separately.
* Speech calls are counted per sitting and overall, so an open page cannot run
  up the OpenAI bill.

Sign-in (accounts.py) is with Google only, and is on when GOOGLE_CLIENT_ID is
set: then every /api/voice call needs a signed-in session, and a sitting can
only be reached by the person it belongs to. Without it (local use) a sitting
is known by its unguessable id alone, so keep that to localhost (the default).

    GET  /api/config                   {google_client_id}
    POST /api/auth/google {credential} sign in (sets the session cookie)
    POST /api/auth/logout
    GET  /api/me                       {user} or 401
    GET  /api/health

Every write must carry the header X-Requested-With: del-voice (a page on
another site cannot add it).

    OPENAI_API_KEY   from the environment or voice/.env
    GOOGLE_CLIENT_ID see accounts.py
    VOICE_DATA       where sittings and the audio cache go (default voice/data)
    VOICE_FAKE=1     no OpenAI: a tone for every "say" (VOICE_FAKE_SECONDS long),
                     canned text for "hear" (tests)
"""

from __future__ import annotations

import asyncio
import difflib
import hashlib
import io
import json
import logging
import math
import os
import re
import secrets
import struct
import time
import wave
from collections import deque
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import accounts

logger = logging.getLogger("voice")

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("VOICE_DATA") or ROOT / "data")
SCRIPT = json.loads((ROOT / "questions.json").read_text(encoding="utf-8"))
QUESTIONS: list[dict] = SCRIPT["questions"]
QID = {q["id"]: i for i, q in enumerate(QUESTIONS)}
ACKS: list[str] = SCRIPT["acks"]
LINES: dict[str, str] = {**SCRIPT["lines"], **{f"ack{i}": a for i, a in enumerate(ACKS)}}

TTS_MODEL = "gpt-4o-mini-tts"
TTS_VOICE = "marin"
TTS_STYLE = ("A warm, clear interviewer talking one-to-one with a grant applicant. "
             "Unhurried, natural pacing; curious and friendly, never stiff.")
STT_MODEL = "gpt-4o-mini-transcribe"
# Spelling help for the transcriber. NOT the question: a transcriber given
# silence tends to hand its prompt back as if it had been said.
STT_PROMPT = "A grant applicant talking about their AI safety research project: evals, sandbagging, interpretability."
MAX_AUDIO_BYTES = 16 * 1024 * 1024   # ~8 min of opus; the page stops at 6
TIMEOUT_S = 45.0
PER_HOUR = {"say": 150, "hear": 60}              # one sitting
PER_HOUR_USER = {"session": 3}                   # one signed-in person
PER_HOUR_IP = {"login": 30}                      # one address
CSRF_HEADER = "del-voice"
# Every sitting together. "voicing" = text-to-speech calls actually made (the
# rest of "say" comes from the disk cache): the script has ~25 lines in all.
PER_HOUR_ALL = {"say": 1500, "hear": 600, "session": 60, "voicing": 200}
EXT = {"webm": "webm", "mp4": "mp4", "m4a": "mp4", "aac": "mp4", "ogg": "ogg", "wav": "wav", "mpeg": "mp3"}
SID = re.compile(r"^[A-Za-z0-9_-]{20,64}$")
FAKE = os.environ.get("VOICE_FAKE") == "1"
FAKE_TEXT = os.environ.get("VOICE_FAKE_TEXT", "This is a test answer.")


# --- the sitting: an append-only log ------------------------------------------------

_locks: dict[str, asyncio.Lock] = {}


def _lock(sid: str) -> asyncio.Lock:
    return _locks.setdefault(sid, asyncio.Lock())


def _log(sid: str) -> Path:
    if not SID.match(sid or ""):   # also keeps the id from being a path
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such sitting.")
    p = DATA / "sessions" / f"{sid}.jsonl"
    if not p.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such sitting.")
    return p


def _records(sid: str) -> list[dict]:
    out = []
    for raw in _log(sid).read_text(encoding="utf-8").splitlines():
        try:
            out.append(json.loads(raw))
        except ValueError:   # a torn last line: the write that made it never returned
            continue
    return out


def _append(sid: str, rec: dict) -> None:
    p = _log(sid)
    with p.open("rb+") as f:   # a torn last line (a crash mid-write) must not swallow this record
        if f.seek(0, 2) and (f.seek(-1, 2), f.read(1))[1] != b"\n":
            f.write(b"\n")
    with p.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"t": round(time.time(), 3), **rec}, ensure_ascii=False) + "\n")


def _place(sid: str) -> tuple[list[str], int]:
    """(this sitting's questions in its own order, how many of them are answered).
    The order is the one logged when the sitting started, so editing
    questions.json never moves a sitting that is under way; a question since
    removed from the script is dropped from it."""
    recs = _records(sid)
    start = next((r for r in recs if r.get("k") == "start"), {})
    order = [q for q in start.get("questions") or [x["id"] for x in QUESTIONS] if q in QID]
    done = {r.get("q") for r in recs if r.get("k") == "answer"}
    n = next((i for i, q in enumerate(order) if q not in done), len(order))
    return order, n


def snapshot(sid: str) -> dict:
    order, n = _place(sid)
    done = n >= len(order)
    return {"sid": sid, "phase": "done" if done else "question",
            "q": None if done else order[n], "n": n, "total": len(order)}


# --- the voice ---------------------------------------------------------------------

_spent: dict[tuple[str, str], deque] = {}


def spend(who: str, kind: str, limit: int, now: Optional[float] = None) -> bool:
    """One call of `kind` by `who`; False once `limit` are used this hour."""
    now = time.time() if now is None else now
    if len(_spent) > 5000:   # sittings gone for an hour hold nothing
        for k in [k for k, v in _spent.items() if not v or now - v[-1] >= 3600]:
            del _spent[k]
    q = _spent.setdefault((who, kind), deque())
    while q and now - q[0] >= 3600:
        q.popleft()
    if len(q) >= limit:
        return False
    q.append(now)
    return True


def _key() -> str:
    key = os.environ.get("OPENAI_API_KEY", "")
    env = ROOT / ".env"
    if not key and env.is_file():
        for raw in env.read_text(encoding="utf-8").splitlines():
            name, _, value = raw.partition("=")
            if name.strip() == "OPENAI_API_KEY":
                key = value.strip().strip("\"'")
    if not key:
        raise RuntimeError("the voice needs OPENAI_API_KEY (environment or voice/.env)")
    return key


_openai = None


def _client():
    global _openai
    if _openai is None:   # one client, one connection pool, for the life of the server
        from openai import AsyncOpenAI
        _openai = AsyncOpenAI(api_key=_key(), timeout=TIMEOUT_S, max_retries=1)
    return _openai


def _tone(seconds: float = 0.6, hz: float = 440.0) -> bytes:
    """VOICE_FAKE: a short tone as WAV, so the page has something real to play."""
    rate = 16000
    frames = b"".join(struct.pack("<h", int(9000 * math.sin(2 * math.pi * hz * i / rate)))
                      for i in range(int(rate * seconds)))
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(frames)
    return buf.getvalue()


async def _voiced(text: str) -> bytes:
    """The text-to-speech call itself (alone, so a test can stand in for it)."""
    r = await _client().audio.speech.create(model=TTS_MODEL, voice=TTS_VOICE, input=text,
                                            instructions=TTS_STYLE, response_format="mp3")
    return r.content


_voicing: dict[str, asyncio.Lock] = {}


async def say(text: str) -> tuple[bytes, str]:
    """`text` as speech: (bytes, media type). Kept on disk: a line is voiced once,
    ever, also when it is asked for twice at the same moment; and every voicing
    is counted, so the fixed lines (not counted per sitting) cannot be used to
    run up calls either."""
    if FAKE:
        return _tone(float(os.environ.get("VOICE_FAKE_SECONDS", "0.6"))), "audio/wav"
    key = hashlib.sha256(f"{TTS_MODEL}|{TTS_VOICE}|{TTS_STYLE}|{text}".encode()).hexdigest()
    cached = DATA / "tts" / f"{key}.mp3"
    if cached.is_file():
        return cached.read_bytes(), "audio/mpeg"
    try:
        async with _voicing.setdefault(key, asyncio.Lock()):
            if cached.is_file():   # voiced while this request waited
                return cached.read_bytes(), "audio/mpeg"
            if not spend("*", "voicing", PER_HOUR_ALL["voicing"]):
                raise RuntimeError("too many new lines voiced this hour")
            data = await _voiced(text)
            cached.parent.mkdir(parents=True, exist_ok=True)
            tmp = cached.with_suffix(f".{secrets.token_hex(4)}.tmp")
            tmp.write_bytes(data)
            tmp.replace(cached)
            return data, "audio/mpeg"
    finally:
        _voicing.pop(key, None)


async def hear(data: bytes, filename: str, mime: str) -> str:
    if FAKE:
        return FAKE_TEXT
    r = await _client().audio.transcriptions.create(model=STT_MODEL, file=(filename, data, mime),
                                                    prompt=STT_PROMPT)
    return (r.text or "").strip()


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9 ]+", "", s.lower()).strip()


FILLERS = {"uh", "um", "uhm", "er", "erm", "ah", "hm", "hmm", "mm", "mhm"}


def heard(text: str, question: str) -> bool:
    """Is `text` something the applicant said? Not noise (under two letters, or
    only "um"s), and not the transcriber's own prompt or Del's question coming back: silence makes
    a transcriber echo its prompt, and an open mic can catch the end of Del."""
    t = _norm(text)
    if len(t.replace(" ", "")) < 2 or all(w in FILLERS for w in t.split()):
        return False
    for other in (STT_PROMPT, question):
        o = _norm(other)
        if difflib.SequenceMatcher(None, t, o).ratio() > 0.85:
            return False
        # A run of the same words, three or more: a piece of the echo. Shorter
        # than that it may be a real, short answer ("Sandbagging.").
        if len(t.split()) >= 3 and f" {t} " in f" {o} ":
            return False
    return True


# --- routes ------------------------------------------------------------------------

accounts.init(DATA)
app = FastAPI(title="Del voice interview", docs_url=None, redoc_url=None, openapi_url=None)

# The page loads scripts and styles from this site only, plus Google's sign-in button.
CSP = ("default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; "
       "frame-src https://accounts.google.com/gsi/; img-src 'self' data:; "
       "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; "
       "connect-src 'self' https://accounts.google.com/gsi/; media-src 'self' blob:; "
       "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")


@app.middleware("http")
async def _headers(request: Request, call_next):
    api = request.url.path.startswith("/api/")
    # A page on another site cannot add a custom header without a preflight,
    # and this API answers none: so every write must carry it.
    if api and request.method not in ("GET", "HEAD", "OPTIONS") \
            and request.headers.get("x-requested-with") != CSRF_HEADER:
        return JSONResponse({"detail": "Bad request origin."}, status_code=403)
    res = await call_next(request)
    if api:
        res.headers.setdefault("Cache-Control", "no-store")
    else:
        res.headers["Cache-Control"] = "no-cache"   # the page is small; always the current one
        res.headers["Content-Security-Policy"] = CSP
        res.headers["X-Frame-Options"] = "DENY"
        res.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    res.headers["X-Robots-Tag"] = "noindex, nofollow"
    res.headers["Permissions-Policy"] = "microphone=(self), camera=(), geolocation=()"
    res.headers["X-Content-Type-Options"] = "nosniff"
    return res


# --- sign-in -----------------------------------------------------------------------

class GoogleIn(BaseModel):
    credential: str = Field(min_length=20, max_length=5000)


def _ip(request: Request) -> str:
    return request.client.host if request.client else "?"


def _me(request: Request) -> Optional[dict]:
    """The signed-in person; 401 if sign-in is on and nobody is. None = sign-in is off."""
    return accounts.require(request) if accounts.on() else None


def _mine(sid: str, me: Optional[dict]) -> None:
    """404 unless this sitting exists and, with sign-in on, belongs to `me`.
    (Somebody else's sitting looks exactly like one that does not exist.)"""
    _log(sid)
    if me is not None and accounts.owner(sid) != me["id"]:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such sitting.")


@app.get("/api/health")
async def health() -> dict:
    return {"ok": True}


@app.get("/api/config")
async def config() -> dict:
    """What the page needs before anyone is signed in."""
    return {"google_client_id": accounts.CLIENT_ID}


@app.post("/api/auth/google")
def google_login(body: GoogleIn, request: Request, response: Response) -> dict:
    if not accounts.on():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Google sign-in is not set up.")
    if not spend(f"ip:{_ip(request)}", "login", PER_HOUR_IP["login"]):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts. Wait a while and try again.")
    u = accounts.sign_in(response, accounts.google_identity(body.credential))
    return {"user": {"name": u["name"], "email": u["email"]}}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response) -> dict:
    accounts.sign_out(request, response)
    return {"ok": True}


@app.get("/api/me")
def me_route(request: Request) -> dict:
    u = _me(request)
    return {"user": u and {"name": u["name"], "email": u["email"]}}


# --- the interview -----------------------------------------------------------------

@app.post("/api/voice/session")
async def new_session(request: Request, fresh: bool = Query(False)) -> dict:
    me = _me(request)
    if me is not None and not fresh:
        # One interview per person unless they ask to start over: also on
        # another device, where the page has no sitting id of its own.
        sid = accounts.latest_sitting(me["id"])
        if sid and (DATA / "sessions" / f"{sid}.jsonl").is_file():
            return snapshot(sid)
    if not ((me is None or spend(f"u{me['id']}", "session", PER_HOUR_USER["session"]))
            and spend("*", "session", PER_HOUR_ALL["session"])):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many new interviews this hour.")
    sid = secrets.token_urlsafe(24)
    p = DATA / "sessions" / f"{sid}.jsonl"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.touch()
    _append(sid, {"k": "start", "questions": [q["id"] for q in QUESTIONS], **({"user": me["id"]} if me else {})})
    if me is not None:
        accounts.add_sitting(sid, me["id"])
    return snapshot(sid)


@app.get("/api/voice/session")
async def get_session(request: Request, sid: str = Query(max_length=64)) -> dict:
    _mine(sid, _me(request))
    return snapshot(sid)


def _spoken(sid: str, m: str) -> str:
    """The words of message `m`, if this sitting may hear it now."""
    order, n = _place(sid)
    if m == "intro":
        return SCRIPT["intro_back" if n else "intro"].format(total=len(order))
    if m == "outro" and n >= len(order):
        return SCRIPT["outro"]
    if m in order[:n + 1]:   # the open question or one already asked: never one ahead
        return QUESTIONS[QID[m]]["text"]
    raise HTTPException(status.HTTP_404_NOT_FOUND, "No such message.")


@app.get("/api/voice/say")
async def say_route(request: Request, sid: str = Query(max_length=64), m: str = Query(max_length=40)) -> Response:
    _mine(sid, _me(request))
    return await _audio(sid, _spoken(sid, m))


@app.get("/api/voice/line")
async def line_route(request: Request, k: str = Query(max_length=20)) -> Response:
    _me(request)
    if k not in LINES:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such line.")
    # Not counted per sitting: a few fixed lines, cached after the first call,
    # and "busy" must still be sayable once the hour's voice is used up.
    return await _audio(None, LINES[k])


async def _audio(sid: Optional[str], text: str) -> Response:
    if sid is not None and not (spend(sid, "say", PER_HOUR["say"]) and spend("*", "say", PER_HOUR_ALL["say"])):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Voice limit reached for this hour.")
    try:
        data, media = await say(text)
    except Exception:
        logger.exception("voice: text-to-speech failed")
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Voice is unavailable right now.")
    return Response(data, media_type=media, headers={"Cache-Control": "private, max-age=3600"})


@app.post("/api/voice/answer")
async def answer(request: Request, sid: str = Query(max_length=64), q: str = Query(max_length=40),
                 audio: UploadFile = File(...)) -> dict:
    _mine(sid, _me(request))   # 404 before a lock is made for an id that is no sitting (of mine)
    async with _lock(sid):
        snap = snapshot(sid)
        if snap["phase"] != "question" or snap["q"] != q:
            raise HTTPException(status.HTTP_409_CONFLICT, "That question is no longer open.")
        data = await audio.read(MAX_AUDIO_BYTES + 1)
        if len(data) > MAX_AUDIO_BYTES:
            raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "That answer is too long.")
        if not data:
            return {"heard": False, "ack": None, **snap}
        if not (spend(sid, "hear", PER_HOUR["hear"]) and spend("*", "hear", PER_HOUR_ALL["hear"])):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Voice limit reached for this hour.")
        mime = (audio.content_type or "audio/webm").split(";")[0].strip().lower()
        ext = EXT.get(mime.split("/")[-1], "webm")
        try:
            text = await hear(data, f"answer.{ext}", mime)
        except Exception:
            logger.exception("voice: transcription failed for %s", sid)
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Voice is unavailable right now.")
        if not heard(text, QUESTIONS[QID[q]]["text"]):
            _append(sid, {"k": "unheard", "q": q, "text": text})
            return {"heard": False, "ack": None, **snap}
        # The recording is kept beside the transcript: transcribers mishear, and a
        # reviewer must be able to check what was actually said.
        name = f"{snap['n']:02d}-{q}.{ext}"
        folder = DATA / "sessions" / sid
        folder.mkdir(parents=True, exist_ok=True)
        (folder / name).write_bytes(data)
        _append(sid, {"k": "answer", "q": q, "text": text, "audio": name, "bytes": len(data)})
        after = snapshot(sid)
        ack = None if after["phase"] == "done" else f"ack{snap['n'] % len(ACKS)}"
        return {"heard": True, "ack": ack, **after}


app.mount("/", StaticFiles(directory=ROOT / "static", html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=os.environ.get("VOICE_HOST", "127.0.0.1"), port=int(os.environ.get("VOICE_PORT", "8930")))
