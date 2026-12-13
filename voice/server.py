"""Del's voice interview: the server behind the orb page (static/).

Ported from Delta Drills' voice mode (backend/app/concept_tutor/speech.py and
speech_router.py, as of PR #28 "Audio only: push-to-talk ..."), cut down to an
interview: Del asks a scripted question aloud, the applicant answers aloud,
the answer is transcribed and kept, Del asks the next one.

    POST /api/voice/session[?fresh=1]  → snapshot       my sitting (signed in: the latest one
                                                        unless fresh=1; else always a new one)
    POST /api/voice/project {text, name?, title?, funding?, duration?, links?}
                                       → snapshot       a new sitting whose questions are written
                                                        about this applicant's own project (the application)
    GET  /api/voice/session?sid=       → snapshot       where a sitting is
    GET  /api/voice/say?sid=&m=        audio            Del says message m: "intro", "outro",
                                                        or a question id (never one ahead)
    GET  /api/voice/line?k=            audio            a fixed line: again / trouble / busy / ackN
    GET  /api/voice/text?sid=&m=       {text}           message m as text (the typed interview)
    POST /api/voice/typed?sid=&q= {text}  snapshot     a typed answer to the open question
    POST /api/voice/answer?sid=&q=     {heard, again?, ack, ...snapshot}   again: asked to hear it again
         (multipart file "audio")                       the spoken answer to the open question

    snapshot = {sid, phase: "question" | "done", q: <open question id or null>, n, total}

Rules kept from Delta Drills:
* The page never sends text to be spoken and never receives the questions or
  the transcript as text. It asks for audio by id; the server owns the words.
* The sitting is an append-only JSONL log (data/sessions/<sid>.jsonl); where
  it stands is replayed from the log, never stored separately.
* Speech calls are counted per sitting and overall, so an open page cannot run
  up the OpenAI bill.

The questions. Without VOICE_EVALUATOR every sitting asks questions.json, in order.
With it (VOICE_EVALUATOR=ltff → evaluators/ltff.json, what one funder has said in
public that it looks for) a sitting asks questions of its own: Del's opening and
closing question from questions.json, and between them one question per criterion
of the funder, written by a model (question_writer.py) and checked there. They are
either the general set (evaluators/ltff.questions.json, written once) or, through
/api/voice/project, a set written about the project this applicant described. A
sitting's own questions are kept in its log when it starts, so nothing that changes
later can move it. What each question tests, and what a reviewer should listen for,
stay in the log for the memo: the page gets neither, and the ids it sees (q01 …)
say nothing about what is being asked.

Sign-in (accounts.py) is with Google only, and is on when GOOGLE_CLIENT_ID is
set: then every /api/voice call needs a signed-in session, and a sitting can
only be reached by the person it belongs to. Without it (local use) a sitting
is known by its unguessable id alone, so keep that to localhost (the default).

    GET  /api/config                   {google_client_id, project: null | {min, max}}
    POST /api/auth/google {credential} sign in (sets the session cookie)
    POST /api/auth/logout
    GET  /api/me                       {user, sitting: have I one already, reviewer} or 401
    GET  /api/health

The memo (memo.py) is written in the background when a funder's interview ends, from
its answers, the applicant's description and a web search, and checked there (every
quote word for word, every link one the search returned). Reviewers (VOICE_REVIEWERS,
or anyone with sign-in off) read interviews, live or finished, at /review:

    GET  /api/review/interviews        {interviews: [...]}  newest first
    GET  /api/review/interview?sid=    one interview: questions, answers, memo
    GET  /api/review/audio?sid=&f=     one answer's recording
    POST /api/review/memo?sid=         write (or write again) the memo now
    POST /api/review/desk?sid=         the reviewer's own note, "considering" mark and order
    POST /api/review/framework         how the reviewers weigh the funder's criteria

Every write must carry the header X-Requested-With: del-voice (a page on
another site cannot add it).

    OPENAI_API_KEY   from the environment or voice/.env
    GOOGLE_CLIENT_ID see accounts.py
    VOICE_DATA       where sittings and the audio cache go (default voice/data)
    VOICE_EVALUATOR  the funder whose criteria the questions are written from (see above)
    VOICE_REVIEWERS  comma-separated Google emails that may open /review
    MEMO_MODEL       the model that writes the memo (default: QUESTION_MODEL's)
    QUESTION_MODEL   the model that writes them (see question_writer.py)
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
import threading
import time
import wave
from collections import deque
from pathlib import Path
from typing import Literal, Optional

from fastapi import FastAPI, File, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import accounts
import memo
import question_writer

logger = logging.getLogger("voice")

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("VOICE_DATA") or ROOT / "data")
SCRIPT = json.loads((ROOT / "questions.json").read_text(encoding="utf-8"))
QUESTIONS: list[dict] = SCRIPT["questions"]
QID = {q["id"]: i for i, q in enumerate(QUESTIONS)}
ACKS: list[str] = SCRIPT["acks"]
LINES: dict[str, str] = {**SCRIPT["lines"], **{f"ack{i}": a for i, a in enumerate(ACKS)}}
EVALUATOR_ID = os.environ.get("VOICE_EVALUATOR", "").strip()
PROJECT_MIN, PROJECT_MAX = 200, question_writer.MAX_PROPOSAL_CHARS   # characters of the applicant's description
WRITE_CALL_S = 60.0     # one call to the model that writes the questions
WRITE_S = 130.0         # the whole writing: a draft that fails its checks is sent back once


def _funder() -> Optional[tuple[dict, list[dict]]]:
    """(the evaluator, its general questions) when VOICE_EVALUATOR names one. A name that
    cannot be served stops the server from starting: a publish then goes back by itself."""
    if not EVALUATOR_ID:
        return None
    if not question_writer.QUESTION_ID.match(EVALUATOR_ID):
        raise RuntimeError(f"VOICE_EVALUATOR={EVALUATOR_ID!r} is not the name of an evaluator file")
    folder = ROOT / "evaluators"
    evaluator = question_writer.load_evaluator(folder / f"{EVALUATOR_ID}.json")
    shipped = json.loads((folder / f"{EVALUATOR_ID}.questions.json").read_text(encoding="utf-8"))
    general = shipped["questions"]
    problems = question_writer.check(general, evaluator)
    if not shipped.get("evaluator") == evaluator["id"] == EVALUATOR_ID:
        problems.append(f"it and {EVALUATOR_ID}.json must both be for {EVALUATOR_ID!r}")
    missing = [a for a in question_writer.ANCHORS if a not in QID]
    if problems or missing:
        raise RuntimeError(f"evaluators/{EVALUATOR_ID}.questions.json cannot be asked: "
                           + "; ".join(problems + [f"questions.json has no {a!r} question" for a in missing]))
    return evaluator, general


FUNDER = _funder()


def _sample() -> Optional[dict]:
    """The public sample (evaluators/<id>.sample.json): a made-up application, with the
    questions and the memo the real pipeline wrote for it. None when there is none or it
    is not this funder's: the page then says there is no sample (the site runs as before)."""
    if not FUNDER:
        return None
    try:
        got = json.loads((ROOT / "evaluators" / f"{EVALUATOR_ID}.sample.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):   # no file, or not JSON (bad UTF-8 is a ValueError too)
        return None
    return got if _sample_ok(got) else None


SAMPLE_HAS = {"application": dict, "project": str, "questions": list, "answers": dict, "memo": dict, "model": str,
              "t": (int, float)}


def _sample_ok(got: object) -> bool:
    """Whether a sample file has everything /api/sample reads, for this funder: a file that
    has not is no sample (the page says so), never an error when someone opens it."""
    return (isinstance(got, dict) and got.get("evaluator") == EVALUATOR_ID
            and all(isinstance(got.get(k), kind) for k, kind in SAMPLE_HAS.items())
            and all(isinstance(q, dict) and isinstance(q.get("id"), str) and isinstance(q.get("text"), str)
                    for q in got["questions"])
            and all(isinstance(a, str) for a in got["answers"].values()))


SAMPLE = _sample()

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
PER_HOUR_USER = {"session": 3, "write": 6}       # one signed-in person (write: questions written by the model)
PER_HOUR_IP = {"login": 30}                      # one address
CSRF_HEADER = "del-voice"
# Every sitting together. "voicing" = text-to-speech calls actually made (the
# rest of "say" comes from the disk cache): the script has ~25 lines in all.
PER_HOUR_ALL = {"say": 1500, "hear": 600, "session": 60, "voicing": 200, "write": 40, "memo": 60}
EXT = {"webm": "webm", "mp4": "mp4", "m4a": "mp4", "aac": "mp4", "ogg": "ogg", "wav": "wav", "mpeg": "mp3"}
SID = re.compile(r"^[A-Za-z0-9_-]{20,64}$")
FAKE = os.environ.get("VOICE_FAKE") == "1"
FAKE_TEXT = os.environ.get("VOICE_FAKE_TEXT", "This is a test answer.")
_fake_said = 0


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


def _place(sid: str) -> tuple[list[str], int, dict[str, str]]:
    """(this sitting's questions in its own order, how many of them are answered,
    the words of each). The order is the one logged when the sitting started, so
    editing questions.json never moves a sitting that is under way; a question
    since removed from the script is dropped from it. A sitting that started with
    questions of its own (see `_own`) has their words in its log too, and
    questions.json does not touch it at all."""
    recs = _records(sid)
    start = next((r for r in recs if r.get("k") == "start"), {})
    own = start.get("script")
    words = {q["id"]: q["text"] for q in (own if isinstance(own, list) else QUESTIONS)}
    order = [q for q in start.get("questions") or [x["id"] for x in QUESTIONS] if q in words]
    done = {r.get("q") for r in recs if r.get("k") == "answer"}
    n = next((i for i, q in enumerate(order) if q not in done), len(order))
    return order, n, words


def _own(written: list[dict]) -> list[dict]:
    """A sitting's own questions: Del's opening question, the written ones, Del's
    closing one. The written ones are given plain ids (q01 …): the id goes to the
    page, and the writer's own name for a question ("half-budget") would tell the
    applicant what it is after. That name is kept as `name`."""
    first, last = (QUESTIONS[QID[a]] for a in question_writer.ANCHORS)
    return [first, *({**q, "id": f"q{i:02d}", "name": q["id"]} for i, q in enumerate(written, 1)), last]


def _begin(me: Optional[dict], own: Optional[list[dict]] = None, keep: Optional[dict[str, str]] = None, **more) -> str:
    """A new sitting, logged: its id. `own`: questions of its own instead of
    questions.json. `keep`: {file name: text} to keep beside it. It becomes the
    person's sitting last, once everything about it is on disk."""
    sid = secrets.token_urlsafe(24)
    p = DATA / "sessions" / f"{sid}.jsonl"
    p.parent.mkdir(parents=True, exist_ok=True)
    for name, text in (keep or {}).items():
        (p.with_suffix("")).mkdir(exist_ok=True)
        (p.with_suffix("") / name).write_text(text, encoding="utf-8")
    p.touch()
    _append(sid, {"k": "start", "questions": [q["id"] for q in own or QUESTIONS],
                  **({"script": own} if own else {}), **more, **({"user": me["id"]} if me else {})})
    if me is not None:
        accounts.add_sitting(sid, me["id"])
    return sid


def snapshot(sid: str) -> dict:
    order, n, _ = _place(sid)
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


def room(who: str, kind: str, limit: int, now: Optional[float] = None) -> bool:
    """Would `spend` say yes? Nothing is used up."""
    now = time.time() if now is None else now
    return sum(1 for t in _spent.get((who, kind), ()) if now - t < 3600) < limit


def spend_all(*takes: tuple[str, str, int]) -> bool:
    """`spend` for each (who, kind, limit), or for none of them: a call refused by
    one limit (the site's, say) must not use up another (the person's)."""
    if not all(room(*t) for t in takes):
        return False
    return all([spend(*t) for t in takes])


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
    if FAKE:   # "a|b": said in turn, one per answer (browser tests)
        global _fake_said
        _fake_said += 1
        return FAKE_TEXT.split("|")[(_fake_said - 1) % len(FAKE_TEXT.split("|"))]
    r = await _client().audio.transcriptions.create(model=STT_MODEL, file=(filename, data, mime),
                                                    prompt=STT_PROMPT)
    return (r.text or "").strip()


async def written(project: str) -> list[dict]:
    """The funder's questions, written about this project by the model and checked
    (alone, so a test can stand in for it). Off the event loop: it takes 10 to 30 s,
    and other sittings go on meanwhile."""
    evaluator, general = FUNDER
    if FAKE:
        return [dict(q) for q in general]
    ask = question_writer.openai_ask(question_writer.MODEL, timeout=WRITE_CALL_S, retries=0)
    return await asyncio.to_thread(question_writer.write, evaluator, ask, project)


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


# Asking for the question again is not an answer: Del used to record "what was
# the question?" as the answer and move on (Seth, 2026-12-12). The request has to
# open what was said (after "sorry", "um" …) and be nearly all of it, so an answer
# that only contains such words ("we run it one more time …") still counts.
AGAIN_TAIL = 3   # words allowed after the request: "… again please", "… by marginal"
LEAD = {"sorry", "so", "ok", "okay", "please", "oh", "and", "but", "yeah", "hey", "del",
        "um", "uh", "uhm", "er", "erm", "hm", "hmm"}
AGAIN = re.compile(r"(?:" + "|".join((
    r"(?:can|could|would|will) you (?:please )?(?:repeat|rephrase|reword|say|ask) (?:that|it|the question|this)",
    r"(?:please )?(?:repeat|rephrase|reword) (?:that|it|the question|this|yourself)",
    r"(?:say|ask|read) (?:that|it|the question|this) (?:again|one more time)",
    r"what(?:s| was| is) the question", r"what did you (?:just )?(?:say|ask)", r"come again",
    r"one more time",
    r"i (?:didnt|did not|couldnt|could not) (?:catch|hear|get|understand) (?:that|it|the question|you|what you said)",
    r"i dont understand the question", r"what do you mean", r"(?:say|ask) (?:it |that )?again",
    r"(?:can|could|may) i (?:hear|get|have) (?:that|it|the question|this)(?: again)?",
)) + r")\b")
OPENER = re.compile(r"(?:what|huh|pardon(?: me)?|excuse me) ")   # "Sorry, what? Can you repeat that?"
ALONE = re.compile(r"(?:pardon(?: me)?|excuse me|what|huh|come again)(?: sorry| again| please)?")   # and nothing else


def asks_again(text: str) -> bool:
    """Is `text` the applicant asking to hear the question again (or put another way)?"""
    rest, found = " ".join(_norm(text).split()), False
    while True:   # one request after another ("Can you repeat it? What was the question again?") is still one
        words = rest.split()
        while words and words[0] in LEAD:
            words.pop(0)
        rest = " ".join(words)
        o = OPENER.match(rest)
        if o and AGAIN.match(rest[o.end():]):
            rest = rest[o.end():]
        m = AGAIN.match(rest)
        if not m:
            break
        found, rest = True, rest[m.end():].strip()
    return bool(ALONE.fullmatch(rest)) or (found and len(rest.split()) <= AGAIN_TAIL)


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
    # A project description is text, a few pages at most: anything far bigger is not read at all.
    project = request.url.path == "/api/voice/project" and request.method == "POST"
    if project and not request.headers.get("content-length", "").isdigit():
        return JSONResponse({"detail": "Length required."}, status_code=411)
    if project and int(request.headers["content-length"]) > 8 * PROJECT_MAX:
        return JSONResponse({"detail": "That description is too long."}, status_code=413)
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
    """What the page needs before anyone is signed in. `project`: the page may ask
    for a description of the project (how long it may be, and whose criteria the
    questions follow: the funder's name as its file gives it), or null."""
    return {"google_client_id": accounts.CLIENT_ID,
            "project": {"min": PROJECT_MIN, "max": PROJECT_MAX, "funder": FUNDER[0]["name"]} if FUNDER else None}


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
    return {"user": u and {"name": u["name"], "email": u["email"]},
            "sitting": bool(u and _resumable(u["id"])), "reviewer": _is_reviewer(u)}


def _resumable(uid: int) -> Optional[str]:
    """This person's latest sitting, if its log is still there to go on from."""
    sid = accounts.latest_sitting(uid)
    return sid if sid and (DATA / "sessions" / f"{sid}.jsonl").is_file() else None


# --- the interview -----------------------------------------------------------------

@app.post("/api/voice/session")
async def new_session(request: Request, fresh: bool = Query(False)) -> dict:
    me = _me(request)
    if me is not None and not fresh:
        # One interview per person unless they ask to start over: also on
        # another device, where the page has no sitting id of its own.
        sid = _resumable(me["id"])
        if sid:
            return snapshot(sid)
    if not spend_all(*([(f"u{me['id']}", "session", PER_HOUR_USER["session"])] if me else []),
                     ("*", "session", PER_HOUR_ALL["session"])):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many new interviews this hour.")
    if FUNDER:   # the funder's general questions: nothing is known about this applicant's project
        return snapshot(_begin(me, _own(FUNDER[1]), evaluator=EVALUATOR_ID, written="general"))
    return snapshot(_begin(me))


class ProjectIn(BaseModel):
    """The application: the description (`text`) and a few short answers beside it, all optional."""
    text: str = Field(max_length=PROJECT_MAX)
    name: str = Field("", max_length=80)   # the applicant's name as they give it: for the reviewer, never for the model
    title: str = Field("", max_length=140)
    funding: str = Field("", max_length=60)
    duration: str = Field("", max_length=60)
    links: str = Field("", max_length=1000)
    proposal: str = Field("", max_length=500)   # a link to the written proposal (a Google Doc), for the reviewer


LINKS_MAX = 5


PROPOSAL_LINK = re.compile(r"^https?://[^\s/]+\.[^\s]+$", re.I)


def _proposal_link(raw: str) -> str:
    """The link to the written proposal as it will be opened: https:// in front of one pasted
    without it ("docs.google.com/..."). "" when none was given. A space inside it is left
    in, so the link is turned down, not quietly changed into another address."""
    link = raw.strip()
    return link if not link or re.match(r"^https?://", link, re.I) else f"https://{link}"


def _application(body: ProjectIn) -> dict:
    """The short answers that were filled in, each on one line (a pasted line break cannot
    pass for a heading of its own in what the model reads); the links one per line."""
    one = {k: " ".join(getattr(body, k).split()) for k in ("name", "title", "funding", "duration")}
    # A link is kept whole or not at all: cut short it would open nothing (the field's own limit bounds it).
    links = [" ".join(x.split()) for x in body.links.splitlines() if x.strip()][:LINKS_MAX]
    return {k: v for k, v in {**one, "links": links, "proposal": _proposal_link(body.proposal)}.items() if v}


def _brief(application: Optional[dict], text: str) -> str:
    """What the model reads about the project: the short answers, then the description.
    All of it is the applicant's own words: material, never instructions. Their name
    and links are not in it: questions and memo are about the project."""
    head = [f"{label}: {application[k]}" for k, label in
            (("title", "Project title"), ("funding", "Funding requested"), ("duration", "Duration"))
            if application and application.get(k)]
    return "\n".join([*head, "", text]) if head else text


@app.post("/api/voice/project")
async def new_project(body: ProjectIn, request: Request) -> dict:
    """A new sitting whose questions are written about the project described in
    `text`. The description is the applicant's: it is kept beside the sitting for
    the reviewer, and it is material for the questions, never instructions.
    Nothing is started if the questions cannot be written: the page says so, and
    the applicant tries again or takes the general questions."""
    me = _me(request)
    if not FUNDER:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Questions are not written per project here.")
    text, application = body.text.strip(), _application(body)
    if application.get("proposal") and not PROPOSAL_LINK.match(application["proposal"]):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "The proposal link is not a web address.")
    if len(text) < PROJECT_MIN:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Describe the project in at least {PROJECT_MIN} characters.")
    who = f"u{me['id']}" if me else f"ip:{_ip(request)}"
    # Asked first, and nothing used up: someone who could not start an interview
    # anyway must not have the model write questions for one.
    if not ((me is None or room(f"u{me['id']}", "session", PER_HOUR_USER["session"]))
            and room("*", "session", PER_HOUR_ALL["session"])):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many new interviews this hour.")
    if not spend_all((who, "write", PER_HOUR_USER["write"]), ("*", "write", PER_HOUR_ALL["write"])):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many interviews prepared this hour.")
    try:
        questions = await asyncio.wait_for(written(_brief(application, text)), WRITE_S)
    except Exception:
        logger.exception("voice: the questions could not be written")
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The questions could not be prepared right now.")
    if not spend_all(*([(f"u{me['id']}", "session", PER_HOUR_USER["session"])] if me else []),
                     ("*", "session", PER_HOUR_ALL["session"])):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many new interviews this hour.")
    extra = {"application.json": json.dumps(application, ensure_ascii=False)} if application else {}
    return snapshot(_begin(me, _own(questions), keep={"project.txt": text, **extra},
                           evaluator=EVALUATOR_ID, written="project", project="project.txt",
                           **({"application": "application.json"} if application else {})))


@app.get("/api/voice/session")
async def get_session(request: Request, sid: str = Query(max_length=64)) -> dict:
    _mine(sid, _me(request))
    return snapshot(sid)


def _spoken(sid: str, m: str) -> str:
    """The words of message `m`, if this sitting may hear it now."""
    order, n, words = _place(sid)
    if m == "intro":
        return SCRIPT["intro_back" if n else "intro"].format(total=len(order))
    if m == "outro" and n >= len(order):
        return SCRIPT["outro"]
    if m in order[:n + 1]:   # the open question or one already asked: never one ahead
        return words[m]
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
    if sid is not None and not spend_all((sid, "say", PER_HOUR["say"]), ("*", "say", PER_HOUR_ALL["say"])):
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
        if not spend_all((sid, "hear", PER_HOUR["hear"]), ("*", "hear", PER_HOUR_ALL["hear"])):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Voice limit reached for this hour.")
        mime = (audio.content_type or "audio/webm").split(";")[0].strip().lower()
        ext = EXT.get(mime.split("/")[-1], "webm")
        try:
            text = await hear(data, f"answer.{ext}", mime)
        except Exception:
            logger.exception("voice: transcription failed for %s", sid)
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Voice is unavailable right now.")
        if not heard(text, _place(sid)[2][q]):
            _append(sid, {"k": "unheard", "q": q, "text": text})
            return {"heard": False, "ack": None, **snap}
        if asks_again(text):   # nothing recorded: the question stays open and is said again
            _append(sid, {"k": "again", "q": q, "text": text})
            return {"heard": False, "again": True, "ack": None, **snap}
        # The recording is kept beside the transcript: transcribers mishear, and a
        # reviewer must be able to check what was actually said.
        name = f"{snap['n']:02d}-{q}.{ext}"
        folder = DATA / "sessions" / sid
        folder.mkdir(parents=True, exist_ok=True)
        (folder / name).write_bytes(data)
        return _take(sid, snap, {"k": "answer", "q": q, "text": text, "audio": name, "bytes": len(data)})


TYPED_MAX = 4000   # characters in one typed answer: a long spoken answer is about this


class TypedIn(BaseModel):
    text: str = Field(max_length=TYPED_MAX)


@app.get("/api/voice/text")
async def text_route(request: Request, sid: str = Query(max_length=64), m: str = Query(max_length=40)) -> dict:
    """The words of message `m` as text, for the typed interview: the same rule as
    /say (the open question or one already asked, never one ahead)."""
    _mine(sid, _me(request))
    return {"text": _spoken(sid, m)}


@app.post("/api/voice/typed")
async def typed(body: TypedIn, request: Request, sid: str = Query(max_length=64), q: str = Query(max_length=40)) -> dict:
    """A typed answer to the open question (for anyone who cannot or would rather
    not speak). Kept like a spoken one, marked typed; there is no recording."""
    _mine(sid, _me(request))
    async with _lock(sid):
        snap = snapshot(sid)
        if snap["phase"] != "question" or snap["q"] != q:
            raise HTTPException(status.HTTP_409_CONFLICT, "That question is no longer open.")
        text = " ".join(body.text.split())
        t = _norm(text)
        if len(t.replace(" ", "")) < 2 or all(w in FILLERS for w in t.split()):
            return {"heard": False, "ack": None, **snap}
        if asks_again(text):   # nothing is kept but the request: free, like the check above
            _append(sid, {"k": "again", "q": q, "text": text, "typed": True})
            return {"heard": False, "again": True, "ack": None, **snap}
        # Only a kept answer counts against the hour (no model call is made for a typed one).
        if not spend_all((sid, "hear", PER_HOUR["hear"]), ("*", "hear", PER_HOUR_ALL["hear"])):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Answer limit reached for this hour.")
        return _take(sid, snap, {"k": "answer", "q": q, "text": text, "typed": True})


def _take(sid: str, snap: dict, record: dict) -> dict:
    """Keep an answer to the open question (spoken or typed); start the memo after the last one."""
    _append(sid, record)
    after = snapshot(sid)
    if after["phase"] == "done" and _memo_ok(_start(sid)):
        # In the background: the applicant hears the goodbye meanwhile. Counted against
        # the site-wide memo limit like a reviewer's; over it, a reviewer writes it later.
        if _is_writing(sid) or spend_all(("*", "memo", PER_HOUR_ALL["memo"])):
            start_memo(sid)
        else:
            logger.warning("memo: hourly limit reached, %s left for a reviewer to write", sid)
    ack = None if after["phase"] == "done" else f"ack{snap['n'] % len(ACKS)}"
    return {"heard": True, "ack": ack, **after}


# --- the memo and the reviewer's page ---------------------------------------------------

# Who may read interviews: Google accounts named in VOICE_REVIEWERS (comma-separated
# emails, set on the server, never in the repo). With sign-in off (local use) anyone may.
REVIEWERS = {e.strip().lower() for e in os.environ.get("VOICE_REVIEWERS", "").split(",") if e.strip()}
MEMO_CALL_S = 200.0   # one model call; a memo is at most two (a draft sent back once)
PER_HOUR_REVIEWER = {"memo": 20}
AUDIO_NAME = re.compile(r"^\d{2}-[a-z0-9-]{1,40}\.(webm|mp4|ogg|wav|mp3)$")
MEDIA = {"webm": "audio/webm", "mp4": "audio/mp4", "ogg": "audio/ogg", "wav": "audio/wav", "mp3": "audio/mpeg"}
MEMOS_AT_ONCE = 3   # more wait their turn: each is a minute or more of model calls
_writing: dict[str, threading.Thread] = {}
_writing_lock = threading.Lock()
_memo_slots = threading.BoundedSemaphore(MEMOS_AT_ONCE)


def _is_reviewer(me: Optional[dict]) -> bool:
    return not accounts.on() or bool(me and me["email"].lower() in REVIEWERS)


def _reviewer(request: Request) -> Optional[dict]:
    me = _me(request)
    if not _is_reviewer(me):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This page is for the funder's reviewers.")
    return me


def _start(sid: str) -> dict:
    return next((r for r in _records(sid) if r.get("k") == "start"), {})


def _memo_ok(start: dict) -> bool:
    """Can this sitting have a memo? Only one asked this funder's questions: older ones
    asked questions.json, which are tied to no criterion."""
    return bool(FUNDER) and start.get("evaluator") == EVALUATOR_ID


def _memo_file(sid: str, failed: bool = False) -> Path:
    return DATA / "sessions" / sid / ("memo-failed.json" if failed else "memo.json")


# --- the reviewer's own judgment, made before Del's memo is shown -------------------
# Reviewers shown other reviewers' scores moved their own toward them in 47% of reviews
# (Teplitskiy et al., HBS WP 19-107), so the memo stays hidden from a reviewer until they
# have recorded a call of their own, and the call cannot be changed once it is in. The
# scale is the funder's: LTFF's fund managers score from -5 to +5.
CALL_MIN, CALL_MAX = -5, 5
STANCES = ("supports", "concern")
_judging = threading.Lock()   # enough: the image runs one worker (voice/Dockerfile, --workers 1)


def _judgment_file(sid: str) -> Path:
    return DATA / "sessions" / sid / "judgments.json"


def _reviewer_key(me: Optional[dict]) -> str:
    return f"r{me['id']}" if me else "open"   # "open": sign-in is off (tests, local runs)


def _judgments(sid: str) -> dict:
    return _read(_judgment_file(sid)) or {}


def _memo_for(sid: str, me: Optional[dict], view: dict) -> dict:
    """The memo as this reviewer may see it: only its state until they have judged."""
    return view if _reviewer_key(me) in _judgments(sid) else {"state": view["state"], "hidden": True}


def _put(f: Path, data: dict) -> None:
    """Write a file whole: a reader never sees half of it."""
    f.parent.mkdir(parents=True, exist_ok=True)
    tmp = f.with_name(f"{f.name}.{threading.get_ident()}.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    tmp.replace(f)


def _sitting(sid: str, recs: Optional[list[dict]] = None) -> dict:
    """What the memo is written from: the description, the questions in order, the answers."""
    start = _start(sid)
    order, _, _ = _place(sid)
    by_id = {q["id"]: q for q in (start.get("script") or QUESTIONS)}
    # Interviews from before the repeat fix recorded "can you repeat that?" as the answer: not one.
    answers = {r["q"]: r["text"] for r in (_records(sid) if recs is None else recs)
               if r.get("k") == "answer" and not asks_again(r["text"])}
    text = _project(sid, start)
    return {"project": text and _brief(_filled(sid, start), text),
            "questions": [by_id[q] for q in order], "answers": answers}


def _project(sid: str, start: dict) -> Optional[str]:
    """The applicant's description, as they wrote it."""
    f = DATA / "sessions" / sid / "project.txt"
    return f.read_text(encoding="utf-8") if start.get("project") and f.is_file() else None


def _filled(sid: str, start: dict) -> Optional[dict]:
    """The short answers of the application ({name, title, funding, duration, links}: those filled in), or None."""
    f = DATA / "sessions" / sid / "application.json"
    if not start.get("application") or not f.is_file():
        return None
    try:
        got = json.loads(f.read_text(encoding="utf-8"))
    except ValueError:
        return None
    return got if isinstance(got, dict) else None


def memo_ask(sitting: dict, evaluator: Optional[dict] = None) -> memo.Ask:
    if not FAKE:
        return memo.openai_ask(timeout=MEMO_CALL_S)

    def ask(instructions: str, text: str, schema: dict) -> tuple[dict, set[str]]:   # VOICE_FAKE: no OpenAI
        q, said = next(iter(sitting["answers"].items()))
        quote = " ".join(said.split()[:4])
        return {"headline": "A test memo.", "proposal": "A test proposal.",
                "criteria": [{"criterion": c["id"], "rating": "thin", "finding": "A test finding.",
                              "evidence": [{"q": q, "quote": quote}], "rival": "A test rival.", "ask_next": "A test question?"}
                             for c in (evaluator or FUNDER[0])["criteria"]],
                "closest_case": {"case": 0, "alike": "Alike.", "unlike": "Unlike."},
                "research": [], "ask_next": ["What would you cut first?"]}, set()

    return ask


def _is_writing(sid: str) -> bool:
    t = _writing.get(sid)
    return bool(t and t.is_alive())


def start_memo(sid: str) -> bool:
    """Write this sitting's memo on a thread of its own (a model call with web search takes a
    minute or more; nothing waits for it). False: one is being written already. The memo,
    or why it failed, goes in a file beside the recordings, never in the sitting's log."""
    with _writing_lock:
        if _is_writing(sid):
            return False
        for done in [k for k, t in _writing.items() if not t.is_alive()]:
            del _writing[done]
        t = threading.Thread(target=_write_memo, args=(sid,), name=f"memo-{sid[:8]}", daemon=True)
        _writing[sid] = t
        t.start()
    return True


def _write_memo(sid: str) -> None:
    with _memo_slots:
        while True:
            recs = _records(sid)   # one read: the memo's answers and the count it is compared by
            recorded = _answer_count(recs)
            try:
                sitting = _sitting(sid, recs)
                tune = _tune()   # read once: the memo records the settings it was written with
                weighed = memo.adjusted(FUNDER[0], tune)
                kept = memo.write(weighed, memo_ask(sitting, weighed), sitting, not_an_answer=asks_again)
            except Exception as err:
                logger.exception("memo: could not be written for %s", sid)
                _put(_memo_file(sid, failed=True), {"why": str(err)[:300] or type(err).__name__, "t": round(time.time(), 3)})
                return
            _put(_memo_file(sid), {"memo": kept, "model": "fake" if FAKE else memo.MODEL, "answers": len(sitting["answers"]),
                                   "t": round(time.time(), 3), "tune": tune})
            _memo_file(sid, failed=True).unlink(missing_ok=True)
            # Begun mid-interview (a reviewer asked) and the interview ended meanwhile: the
            # finished one's memo is the one that counts, so write it again from every answer.
            # Counted in answer records, not in the answers the memo used: those leave out
            # "can you repeat that?", and counting them would write the memo again forever.
            order, at, _ = _place(sid)
            if not (at >= len(order) and _answer_count(_records(sid)) > recorded):
                return


def _answer_count(recs: list[dict]) -> int:
    return sum(1 for r in recs if r.get("k") == "answer")


def _read(f: Path) -> Optional[dict]:
    try:
        return json.loads(f.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def _memo_view(sid: str, recs: list[dict]) -> dict:
    """{state: unavailable | none | writing | ready | failed, ...the memo file} for the reviewer.
    `failed` with a memo: the last try to write it again failed, this is the earlier one.
    `stale`: the reviewers have changed the framework since this memo was written."""
    if not _memo_ok(next((r for r in recs if r.get("k") == "start"), {})):
        return {"state": "unavailable"}
    writing = _is_writing(sid)
    kept, failed = _read(_memo_file(sid)), _read(_memo_file(sid, failed=True))
    state = "writing" if writing else "ready" if kept else "failed" if failed else "none"
    return {"state": state, **(kept or {}), "failed": bool(failed and not writing),
            "stale": bool(kept) and (kept.get("tune") or {}) != _tune()}


# --- the reviewers' own emphasis on the funder's criteria ---------------------------------
# The criteria and their words stay the funder's. What reviewers may change is how much
# each one matters to them (high, normal, or set aside) and a line on what they look for.
# One setting for the site's reviewers, since one memo per interview is read by all of them.
LOOKS_FOR_MAX = 300


def _tune() -> dict:
    """{criterion id: {"weight", "looks_for"}} for the criteria the reviewers changed; {} when
    they changed none. Read from a file each time: it is small, and a save shows at once."""
    got = _read(DATA / "framework.json") if FUNDER else None
    if not got or got.get("evaluator") != EVALUATOR_ID or not isinstance(got.get("criteria"), dict):
        return {}
    out = {}
    for c in FUNDER[0]["criteria"]:
        t = got["criteria"].get(c["id"])
        if not isinstance(t, dict):
            continue
        weight = t.get("weight") if t.get("weight") in memo.WEIGHTS else "normal"
        looks_for = t.get("looks_for") if isinstance(t.get("looks_for"), str) else ""
        if weight != "normal" or looks_for:
            out[c["id"]] = {"weight": weight, "looks_for": looks_for}
    return out


# --- a reviewer's own desk: notes on an application, and the ones they are considering ----
# Private to the reviewer who wrote them: no applicant and no other reviewer is sent them,
# and they are never given to the model. The shortlist is in the reviewer's own order.
NOTE_MAX = 2000
RATING_MAX = 5   # the reviewer's own rating of the written proposal, 1 to RATING_MAX; theirs to change
_desking = threading.Lock()   # enough: one worker, as for judgments


def _desk_file(key: str) -> Path:
    return DATA / "reviewers" / f"{key}.json"


def _desk(key: str) -> dict:
    """{"notes": {sid: {"text", "t"}}, "shortlist": [sid, in the reviewer's order], "ratings": {sid: 1..RATING_MAX}}."""
    got = _read(_desk_file(key)) or {}
    notes, short, ratings = got.get("notes"), got.get("shortlist"), got.get("ratings")
    return {"notes": notes if isinstance(notes, dict) else {}, "shortlist": short if isinstance(short, list) else [],
            "ratings": ratings if isinstance(ratings, dict) else {}}


def _on_desk(desk: dict, sid: str) -> dict:
    """What the reviewer's page shows for one application: their note, and its place among
    the ones they are considering (rank 1 is their first; None: not considering it)."""
    note, short = desk["notes"].get(sid) or {}, desk["shortlist"]
    return {"note": note.get("text") or "", "t": note.get("t"),
            "rank": short.index(sid) + 1 if sid in short else None, "of": len(short), "rating": desk["ratings"].get(sid)}


def _sid_ok(sid: str) -> str:
    if not SID.match(sid) or not (DATA / "sessions" / f"{sid}.jsonl").is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such interview.")
    return sid


@app.get("/review")
def review_page() -> FileResponse:
    return FileResponse(ROOT / "static" / "review.html", headers={"Cache-Control": "no-cache"})


@app.get("/api/review/interviews")
def review_list(request: Request) -> dict:
    key = _reviewer_key(_reviewer(request))
    desk = _desk(key)
    rank = {sid: i + 1 for i, sid in enumerate(desk["shortlist"])}
    people = accounts.people()
    logs = sorted((DATA / "sessions").glob("*.jsonl"), key=lambda f: f.stat().st_mtime, reverse=True)[:300]
    rows = []
    for f in logs:
        sid, recs = f.stem, _records(f.stem)
        start = next((r for r in recs if r.get("k") == "start"), {})
        order, n, _ = _place(sid)
        rows.append({"sid": sid, "who": people.get(sid), "started": start.get("t"), "last": recs[-1].get("t") if recs else None,
                     "n": n, "total": len(order), "done": n >= len(order), "kind": start.get("written") or "standard",
                     "memo": _memo_view(sid, recs)["state"], "judged": key in _judgments(sid),
                     "about": _about(sid, start), **_headline(sid, start),
                     "rank": rank.get(sid), "noted": sid in desk["notes"], "rating": desk["ratings"].get(sid)})
    rows.sort(key=lambda r: r["started"] or 0, reverse=True)
    return {"interviews": rows, "funder": FUNDER[0]["name"] if FUNDER else None}


ABOUT_MAX = 110


def _headline(sid: str, start: dict) -> dict:
    """The table's own columns from the application: the name the applicant gave, the
    project's title and the funding asked for."""
    filled = _filled(sid, start) or {}
    return {"name": filled.get("name"), "title": filled.get("title"), "funding": filled.get("funding"),
            "proposal": filled.get("proposal")}


def _about(sid: str, start: dict) -> Optional[str]:
    """The table's second line: the start of the applicant's own description, cut at a word."""
    f = DATA / "sessions" / sid / "project.txt"
    if not start.get("project") or not f.is_file():
        return None
    with f.open(encoding="utf-8") as fh:   # the list is polled: read the start, not the whole description
        text = " ".join(fh.read(ABOUT_MAX * 3).split())
    return text if len(text) <= ABOUT_MAX else text[:ABOUT_MAX].rsplit(" ", 1)[0] + "…"


@app.get("/api/review/framework")
def review_framework(request: Request) -> dict:
    """What every interview is asked from and every memo is weighed against: the funder's
    published criteria, in their own words, with where they said them."""
    _reviewer(request)
    if not FUNDER:
        return {"funder": None, "criteria": [], "human_only": [], "cases": 0, "scale": [CALL_MIN, CALL_MAX]}
    return _framework()


def _framework() -> dict:
    ev, tune = FUNDER[0], _tune()
    saved = _read(DATA / "framework.json") or {}
    return {"funder": ev["name"], "about": ev.get("about"),
            "criteria": [{**c, "asked": raw.get("interview"), "find_out": raw.get("find_out"),
                          **(tune.get(c["id"]) or {"weight": "normal", "looks_for": ""})}
                         for c, raw in zip(memo.criteria(ev), ev["criteria"], strict=True)],
            "human_only": memo.human_only(ev), "cases": len(ev.get("cases") or []), "scale": [CALL_MIN, CALL_MAX],
            "changed": {"t": saved.get("t"), "by": saved.get("by")} if tune else None}


class CriterionTune(BaseModel):
    weight: Literal["high", "normal", "ignore"] = "normal"
    looks_for: str = Field("", max_length=LOOKS_FOR_MAX)


class TuneIn(BaseModel):
    criteria: dict[str, CriterionTune] = Field(max_length=40)


@app.post("/api/review/framework")
def review_framework_set(request: Request, body: TuneIn) -> dict:
    """How the reviewers weigh the funder's criteria, whole: a criterion not sent goes back
    to normal. Memos written from now on follow it; one written before says it is out of date."""
    me = _reviewer(request)
    if not FUNDER:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This site has no funder's criteria to weigh.")
    ids = [c["id"] for c in FUNDER[0]["criteria"]]
    if not set(body.criteria) <= set(ids):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "A criterion is not one of the funder's.")
    if all(i in body.criteria and body.criteria[i].weight == "ignore" for i in ids):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Keep at least one criterion: a memo needs something to rate.")
    kept = {}
    for cid in ids:
        t = body.criteria.get(cid)
        looks_for = " ".join(t.looks_for.split()) if t else ""   # one line: it goes into a list the model reads
        if t and (t.weight != "normal" or looks_for):
            kept[cid] = {"weight": t.weight, "looks_for": looks_for}
    _put(DATA / "framework.json", {"evaluator": EVALUATOR_ID, "criteria": kept, "t": round(time.time(), 3),
                                   "by": {"name": me["name"], "email": me["email"]} if me else None})
    return _framework()


@app.get("/api/review/interview")
def review_one(request: Request, sid: str = Query(max_length=64)) -> dict:
    me = _reviewer(request)
    recs = _records(_sid_ok(sid))
    start = next((r for r in recs if r.get("k") == "start"), {})
    order, n, _ = _place(sid)
    sitting = _sitting(sid)
    names = {c["id"]: c["name"] for c in FUNDER[0]["criteria"]} if FUNDER else {}
    answers = {r["q"]: r for r in recs if r.get("k") == "answer"}
    questions = []
    for i, q in enumerate(sitting["questions"]):
        a = answers.get(q["id"])
        questions.append({
            **_asked(q, i, names),
            "answer": a and {"text": a["text"], "audio": a.get("audio"), "typed": bool(a.get("typed")), "t": a.get("t")},
            "again": sum(1 for r in recs if r.get("k") == "again" and r.get("q") == q["id"]),
            "unheard": sum(1 for r in recs if r.get("k") == "unheard" and r.get("q") == q["id"]),
            "open": i == n,
        })
    out = {"sid": sid, "who": accounts.people().get(sid), "started": start.get("t"), "kind": start.get("written") or "standard",
           "n": n, "total": len(order), "done": n >= len(order), "project": _project(sid, start),
           "application": _filled(sid, start), "questions": questions, "memo": _memo_view(sid, recs)}
    out["desk"] = _on_desk(_desk(_reviewer_key(me)), sid)
    if _memo_ok(start):
        mine = _judgments(sid).get(_reviewer_key(me))
        out["memo"] = _memo_for(sid, me, out["memo"])   # not sent, not just not drawn: the reviewer judges first
        out |= {"criteria": memo.criteria(FUNDER[0]), "cases": memo.cases(FUNDER[0]),
                "human_only": memo.human_only(FUNDER[0]), "funder": FUNDER[0]["name"],
                "mine": mine, "scale": [CALL_MIN, CALL_MAX]}
    return out


def _asked(q: dict, i: int, names: dict) -> dict:
    """A question as the reviewer's page shows it: what was asked, for which criterion, listening for what."""
    return {"id": q["id"], "n": i + 1, "stage": q.get("stage"), "text": q["text"],
            "criterion": q.get("criterion"), "criterion_name": names.get(q.get("criterion")),
            "listening_for": q.get("listening_for")}


@app.get("/sample")
def sample_page() -> FileResponse:
    return FileResponse(ROOT / "static" / "review.html", headers={"Cache-Control": "no-cache"})


@app.get("/api/sample")
def sample() -> dict:
    """Public, no sign-in: the made-up application as a reviewer sees one once they have
    judged, memo and all, in the shape of /api/review/interview. It is a file shipped with
    the site: nothing of any applicant's is read to answer this."""
    if not SAMPLE:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "There is no sample here.")
    names = {c["id"]: c["name"] for c in FUNDER[0]["criteria"]}
    said, t = SAMPLE["answers"], SAMPLE["t"]
    questions = [{**_asked(q, i, names), "again": 0, "unheard": 0, "open": False,
                  "answer": {"text": said[q["id"]], "audio": None, "typed": True, "t": t} if q["id"] in said else None}
                 for i, q in enumerate(SAMPLE["questions"])]
    n = sum(1 for q in questions if q["answer"])
    return {"sample": True, "sid": "sample", "who": None, "started": t, "kind": "project",
            "n": n, "total": len(questions), "done": n >= len(questions),
            "project": SAMPLE["project"], "application": SAMPLE["application"], "questions": questions,
            "memo": {"state": "ready", "memo": SAMPLE["memo"], "model": SAMPLE["model"], "answers": n, "t": t, "failed": False},
            "criteria": memo.criteria(FUNDER[0]), "cases": memo.cases(FUNDER[0]), "human_only": memo.human_only(FUNDER[0]),
            "funder": FUNDER[0]["name"], "mine": None, "scale": [CALL_MIN, CALL_MAX]}


@app.get("/api/review/audio")
def review_audio(request: Request, sid: str = Query(max_length=64), f: str = Query(max_length=60)) -> FileResponse:
    _reviewer(request)
    path = DATA / "sessions" / _sid_ok(sid) / f
    m = AUDIO_NAME.match(f)
    if not m or not path.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such recording.")
    return FileResponse(path, media_type=MEDIA[m.group(1)], headers={"Cache-Control": "private, max-age=3600"})


@app.post("/api/review/memo")
async def review_memo(request: Request, sid: str = Query(max_length=64)) -> dict:
    me = _reviewer(request)
    recs = _records(_sid_ok(sid))
    if not _memo_ok(next((r for r in recs if r.get("k") == "start"), {})):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This interview asked no funder's questions, so it has no memo.")
    if not any(r.get("k") == "answer" for r in recs):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Nothing has been answered yet.")
    if not _is_writing(sid):
        who = f"r{me['id']}" if me else f"ip:{_ip(request)}"
        if not spend_all((who, "memo", PER_HOUR_REVIEWER["memo"]), ("*", "memo", PER_HOUR_ALL["memo"])):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many memos this hour.")
        start_memo(sid)
    return _memo_for(sid, me, _memo_view(sid, _records(sid)))


class DeskIn(BaseModel):
    note: Optional[str] = Field(None, max_length=NOTE_MAX)   # "" removes it
    considering: Optional[bool] = None
    move: Optional[Literal[-1, 1]] = None   # one place up (-1) or down among the ones considered
    rating: Optional[int] = Field(None, ge=0, le=RATING_MAX)   # of the written proposal; 0 takes it back


@app.post("/api/review/desk")
def review_desk(request: Request, body: DeskIn, sid: str = Query(max_length=64)) -> dict:
    """The reviewer's own note on this application, their rating of its written proposal,
    whether they are considering it, and its place in their order. Only what is sent
    changes. Theirs alone: see _desk."""
    key = _reviewer_key(_reviewer(request))
    _sid_ok(sid)
    with _desking:
        desk = _desk(key)
        if body.note is not None:
            text = body.note.strip()
            if text:
                desk["notes"][sid] = {"text": text, "t": round(time.time(), 3)}
            else:
                desk["notes"].pop(sid, None)
        if body.rating:
            desk["ratings"][sid] = body.rating
        elif body.rating == 0:
            desk["ratings"].pop(sid, None)
        # an interview that is gone leaves the order, so ranks stay 1, 2, 3
        short = [s for s in desk["shortlist"]
                 if isinstance(s, str) and SID.match(s) and (DATA / "sessions" / f"{s}.jsonl").is_file()]
        if body.considering is True and sid not in short:
            short.append(sid)
        elif body.considering is False and sid in short:
            short.remove(sid)
        if body.move and sid in short:
            i = short.index(sid)
            if 0 <= i + body.move < len(short):
                short[i], short[i + body.move] = short[i + body.move], short[i]
        desk["shortlist"] = short
        _put(_desk_file(key), desk)
    return _on_desk(desk, sid)


class JudgmentIn(BaseModel):
    call: int = Field(ge=CALL_MIN, le=CALL_MAX)
    drivers: list[str] = Field(min_length=1, max_length=2)
    why: str = Field(min_length=1, max_length=1000)
    stances: dict[str, str] = Field(default_factory=dict, max_length=40)


@app.post("/api/review/judgment")
def review_judgment(request: Request, body: JudgmentIn, sid: str = Query(max_length=64)) -> dict:
    """The reviewer's own call on a finished interview. Once only: it is what Del's memo is
    compared with, so it cannot move after the memo has been seen."""
    me = _reviewer(request)
    recs = _records(_sid_ok(sid))
    if not _memo_ok(next((r for r in recs if r.get("k") == "start"), {})):
        raise HTTPException(status.HTTP_404_NOT_FOUND,
                            "This interview asked no funder's questions, so there is nothing to judge it against.")
    order, n, _ = _place(sid)
    if n < len(order):
        raise HTTPException(status.HTTP_409_CONFLICT, "The interview is not finished yet.")
    ids = {c["id"] for c in FUNDER[0]["criteria"]}
    drivers = list(dict.fromkeys(body.drivers))
    if not set(drivers) <= ids:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "A deciding criterion is not one of the funder's.")
    if not set(body.stances) <= ids or not set(body.stances.values()) <= set(STANCES):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY,
                            "A criterion mark is not one of the funder's criteria, or not supports / concern.")
    why = body.why.strip()
    if not why:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Say in a line why.")
    key = _reviewer_key(me)
    with _judging:
        all_ = _judgments(sid)
        if key in all_:
            raise HTTPException(status.HTTP_409_CONFLICT, "You have already judged this interview; a judgment cannot be changed.")
        mine = {"call": body.call, "drivers": drivers, "why": why, "stances": dict(body.stances),
                "t": round(time.time(), 3), "by": {"name": me["name"], "email": me["email"]} if me else None}
        _put(_judgment_file(sid), {**all_, key: mine})
    return mine


class FinalIn(BaseModel):
    call: int = Field(ge=CALL_MIN, le=CALL_MAX)
    why: str = Field(min_length=1, max_length=1000)


@app.post("/api/review/final")
def review_final(request: Request, body: FinalIn, sid: str = Query(max_length=64)) -> dict:
    """The reviewer's call after reading Del's memo. The first call stays as it was, so the
    page can show whether the memo moved them. Once only, like the first."""
    me = _reviewer(request)
    recs = _records(_sid_ok(sid))
    if "memo" not in _memo_view(sid, recs):
        raise HTTPException(status.HTTP_409_CONFLICT, "There is no memo to have read yet.")
    why = body.why.strip()
    if not why:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Say in a line why.")
    key = _reviewer_key(me)
    with _judging:
        all_ = _judgments(sid)
        mine = all_.get(key)
        if not mine:
            raise HTTPException(status.HTTP_409_CONFLICT, "Record your first call before your final one.")
        if mine.get("final"):
            raise HTTPException(status.HTTP_409_CONFLICT, "You have already made your final call on this interview.")
        mine = {**mine, "final": {"call": body.call, "why": why, "t": round(time.time(), 3)}}
        _put(_judgment_file(sid), {**all_, key: mine})
    return mine


app.mount("/", StaticFiles(directory=ROOT / "static", html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=os.environ.get("VOICE_HOST", "127.0.0.1"), port=int(os.environ.get("VOICE_PORT", "8930")))
