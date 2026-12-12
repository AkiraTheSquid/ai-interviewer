"""server.py, without OpenAI (VOICE_FAKE=1) and in a throwaway data folder.

    voice/.venv/bin/python voice/tests/test_server.py
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

os.environ["VOICE_FAKE"] = "1"
os.environ["VOICE_DATA"] = tempfile.mkdtemp(prefix="voice-test-")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import server  # noqa: E402

c = TestClient(server.app)
WAV = server._tone(0.2)
IDS = [q["id"] for q in server.QUESTIONS]


def new() -> dict:
    r = c.post("/api/voice/session")
    assert r.status_code == 200, r.text
    return r.json()


def answer(sid: str, q: str, data: bytes = WAV):
    return c.post(f"/api/voice/answer?sid={sid}&q={q}", files={"audio": ("answer.wav", data, "audio/wav")})


def test_whole_interview():
    s = new()
    sid = s["sid"]
    assert s == {"sid": sid, "phase": "question", "q": IDS[0], "n": 0, "total": len(IDS)}
    assert c.get(f"/api/voice/say?sid={sid}&m=intro").headers["content-type"] == "audio/wav"
    for i, q in enumerate(IDS):
        assert c.get(f"/api/voice/say?sid={sid}&m={q}").status_code == 200
        r = answer(sid, q).json()
        last = i == len(IDS) - 1
        assert r["heard"] is True and r["n"] == i + 1
        assert r["phase"] == ("done" if last else "question")
        assert r["q"] == (None if last else IDS[i + 1])
        assert (r["ack"] is None) if last else (r["ack"] in server.LINES)
        assert "text" not in r   # the transcript never goes back to the page
    assert c.get(f"/api/voice/say?sid={sid}&m=outro").status_code == 200
    assert c.get(f"/api/voice/session?sid={sid}").json()["phase"] == "done"
    recs = server._records(sid)
    assert [r["q"] for r in recs if r["k"] == "answer"] == IDS
    assert all((server.DATA / "sessions" / sid / r["audio"]).is_file() for r in recs if r["k"] == "answer")
    assert answer(sid, IDS[-1]).status_code == 409   # nothing is open any more


def test_never_one_ahead():
    sid = new()["sid"]
    assert c.get(f"/api/voice/say?sid={sid}&m={IDS[1]}").status_code == 404   # not asked yet
    assert c.get(f"/api/voice/say?sid={sid}&m=outro").status_code == 404      # not done yet
    assert c.get(f"/api/voice/say?sid={sid}&m=nope").status_code == 404
    assert answer(sid, IDS[1]).status_code == 409                             # not the open question
    assert c.get(f"/api/voice/session?sid={sid}").json()["n"] == 0
    answer(sid, IDS[0])
    assert c.get(f"/api/voice/say?sid={sid}&m={IDS[0]}").status_code == 200   # an asked one may be heard again
    assert c.get(f"/api/voice/say?sid={sid}&m={IDS[1]}").status_code == 200


def test_bad_sittings():
    for sid in ("", "short", "../../etc/passwd", "a" * 30, "..%2F" * 6):
        assert c.get("/api/voice/session", params={"sid": sid}).status_code == 404, sid
        assert c.get("/api/voice/say", params={"sid": sid, "m": "intro"}).status_code == 404, sid
        assert c.post("/api/voice/answer", params={"sid": sid, "q": IDS[0]},
                      files={"audio": ("a.wav", WAV, "audio/wav")}).status_code == 404, sid
    assert not server._locks.get("a" * 30)   # no lock is made for an id that is no sitting


def test_not_heard():
    sid = new()["sid"]
    r = answer(sid, IDS[0], b"").json()   # an empty recording
    assert r["heard"] is False and r["n"] == 0 and r["q"] == IDS[0]
    q0 = server.QUESTIONS[0]["text"]
    for said in ("", ".", "uh", server.STT_PROMPT, q0, q0.split(":")[1].strip(), "No need to polish it."):
        old, server.FAKE_TEXT = server.FAKE_TEXT, said
        try:
            r = answer(sid, IDS[0]).json()
        finally:
            server.FAKE_TEXT = old
        assert r["heard"] is False and r["n"] == 0, said
    assert answer(sid, IDS[0]).json()["heard"] is True


def test_heard_rule():
    q = server.QUESTIONS[1]["text"]
    for said in ("Sandbagging.", "Evals", "Whether cheap black-box checks can catch a model that underperforms on purpose.",
                 "No.", "The idea itself is simple"):
        assert server.heard(said, q), said
    for said in ("", "a", "?!", "Um, uh... hmm.", server.STT_PROMPT, q, "the one thing you are trying to find out"):
        assert not server.heard(said, q), said


def test_lines_and_limits():
    for k in ("again", "trouble", "busy", "ack0", f"ack{len(server.ACKS) - 1}"):
        assert c.get(f"/api/voice/line?k={k}").status_code == 200, k
    assert c.get("/api/voice/line?k=nope").status_code == 404
    assert c.get(f"/api/voice/line?k=ack{len(server.ACKS)}").status_code == 404
    sid = new()["sid"]
    old = dict(server.PER_HOUR)
    server.PER_HOUR.update(say=2, hear=0)
    try:
        assert [c.get(f"/api/voice/say?sid={sid}&m=intro").status_code for _ in range(3)] == [200, 200, 429]
        assert answer(sid, IDS[0]).status_code == 429
        assert c.get("/api/voice/line?k=busy").status_code == 200   # still sayable
    finally:
        server.PER_HOUR.update(old)
    assert server.spend("x", "say", 2, now=0) and server.spend("x", "say", 2, now=1)
    assert not server.spend("x", "say", 2, now=2)
    assert server.spend("x", "say", 2, now=3601)   # the first one is an hour old


def test_script_edits_do_not_move_a_sitting():
    sid = new()["sid"]
    answer(sid, IDS[0])
    old = server.QUESTIONS[:]
    try:   # the script is edited mid-sitting: a question put first, one removed, the rest reversed
        server.QUESTIONS[:] = [{"id": "brand-new", "stage": "x", "text": "A new first question?"}] + old[::-1]
        server.QUESTIONS.remove(next(q for q in server.QUESTIONS if q["id"] == IDS[2]))
        server.QID.clear()
        server.QID.update({q["id"]: i for i, q in enumerate(server.QUESTIONS)})
        s = c.get(f"/api/voice/session?sid={sid}").json()
        assert (s["q"], s["n"], s["total"]) == (IDS[1], 1, len(IDS) - 1), s   # its own order, less the removed one
        assert c.get(f"/api/voice/say?sid={sid}&m=brand-new").status_code == 404   # not part of this sitting
        assert answer(sid, IDS[1]).json()["q"] == IDS[3]
        fresh = new()
        assert fresh["q"] == "brand-new" and fresh["total"] == len(IDS)   # a new sitting gets the new script
    finally:
        server.QUESTIONS[:] = old
        server.QID.clear()
        server.QID.update({q["id"]: i for i, q in enumerate(old)})


def test_torn_log_line():
    sid = new()["sid"]
    answer(sid, IDS[0])
    log = server.DATA / "sessions" / f"{sid}.jsonl"
    with log.open("a", encoding="utf-8") as f:
        f.write('{"t": 1, "k": "answer", "q": "' + IDS[1][:3])   # a crash mid-write: no end, no newline
    assert c.get(f"/api/voice/session?sid={sid}").json()["n"] == 1   # the torn line counts for nothing
    assert answer(sid, IDS[1]).json()["n"] == 2                      # and does not swallow the next record
    assert c.get(f"/api/voice/session?sid={sid}").json()["q"] == IDS[2]


def test_a_line_is_voiced_once():
    import asyncio
    calls = []

    async def voiced(text):
        calls.append(text)
        await asyncio.sleep(0.05)
        return b"mp3:" + text.encode()

    async def many(text, k):
        return await asyncio.gather(*(server.say(text) for _ in range(k)))

    old = server.FAKE, server._voiced, dict(server.PER_HOUR_ALL)
    server.FAKE, server._voiced = False, voiced
    try:
        out = asyncio.run(many("Asked for six times at once.", 6))
        assert calls == ["Asked for six times at once."] and len({o[0] for o in out}) == 1, calls
        assert asyncio.run(many("Asked for six times at once.", 3))[0][1] == "audio/mpeg" and len(calls) == 1   # from disk
        server.PER_HOUR_ALL["voicing"] = 0
        try:
            asyncio.run(server.say("One line too many this hour."))
            raise AssertionError("voiced past the hourly cap")
        except RuntimeError:
            pass
        assert len(calls) == 1
        assert asyncio.run(server.say("Asked for six times at once."))[0].startswith(b"mp3:")   # cached lines still play
    finally:
        server.FAKE, server._voiced = old[0], old[1]
        server.PER_HOUR_ALL.update(old[2])


def test_page_is_served():
    r = c.get("/")
    assert r.status_code == 200 and "DelVoice.mount" in r.text
    assert r.headers["cache-control"] == "no-cache"
    assert c.get("/voice.js").status_code == 200 and c.get("/voice.css").status_code == 200
    assert c.get("/questions.json").status_code == 404   # the questions are not a file the page can read
    assert c.get("/openapi.json").status_code == 404


if __name__ == "__main__":
    tests = [(n, f) for n, f in sorted(globals().items()) if n.startswith("test_") and callable(f)]
    for name, fn in tests:
        fn()
        print("ok  ", name)
    print(f"{len(tests)} passed")
