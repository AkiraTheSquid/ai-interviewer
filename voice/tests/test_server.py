"""server.py, without OpenAI (VOICE_FAKE=1) and in a throwaway data folder.

    voice/.venv/bin/python voice/tests/test_server.py
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import time
from pathlib import Path

for name in ("GOOGLE_CLIENT_ID", "GOOGLE_CERTS_URL", "VOICE_COOKIE_SECURE", "VOICE_EVALUATOR"):
    os.environ.pop(name, None)   # sign-in starts off, whatever the shell has set; the tests switch it on themselves
os.environ["VOICE_FAKE"] = "1"
os.environ["VOICE_DATA"] = tempfile.mkdtemp(prefix="voice-test-")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import server  # noqa: E402

assert server.FUNDER is None, "run this file on its own: server.py reads VOICE_EVALUATOR once, when it is first imported"
WRITE = {"X-Requested-With": "del-voice"}   # every write must carry it
c = TestClient(server.app, headers=WRITE)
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


def test_asking_for_the_question_again_records_nothing_and_keeps_it_open():
    sid = new()["sid"]
    real = server.hear
    for said in ("What was the question?", "Sorry, could you repeat that?", "Can you say that again please",
                 "Pardon?", "Sorry, what?", "I didn't catch that.", "Could you rephrase the question?", "Come again?"):
        async def hear(*a, said=said):
            return said
        server.hear = hear
        try:
            r = answer(sid, IDS[0]).json()
        finally:
            server.hear = real
        assert r["heard"] is False and r.get("again") is True and r["n"] == 0 and r["q"] == IDS[0], said
    kinds = [x["k"] for x in server._records(sid)]
    assert "answer" not in kinds and kinds.count("again") == 8
    assert c.get("/api/voice/line?k=repeat").status_code == 200
    assert answer(sid, IDS[0]).json()["heard"] is True   # a real answer still counts afterwards


def test_typed_answers_go_through_the_same_sitting():
    sid = new()["sid"]
    typed = lambda q, text: c.post(f"/api/voice/typed?sid={sid}&q={q}", json={"text": text})   # noqa: E731
    assert c.get(f"/api/voice/text?sid={sid}&m={IDS[0]}").json() == {"text": server.QUESTIONS[0]["text"]}
    assert c.get(f"/api/voice/text?sid={sid}&m={IDS[1]}").status_code == 404   # never one ahead
    assert typed(IDS[1], "An answer.").status_code == 409                       # not the open question
    assert typed(IDS[0], "  um ").json()["heard"] is False
    r = typed(IDS[0], "Sorry, what was the question?").json()
    assert r["heard"] is False and r["again"] is True and r["n"] == 0
    assert typed(IDS[0], "x" * (server.TYPED_MAX + 1)).status_code == 422
    used = len(server._spent.get((sid, "hear"), ()))
    for _ in range(5):
        typed(IDS[0], "uh")
        typed(IDS[0], "Can you repeat that?")
    assert len(server._spent.get((sid, "hear"), ())) == used   # turned away: nothing used up
    r = typed(IDS[0], "We built   password-locked\nmodels.").json()
    assert r["heard"] is True and r["n"] == 1 and r["q"] == IDS[1] and "text" not in r
    answer(sid, IDS[1])                                                          # spoken and typed mix
    rec = [x for x in server._records(sid) if x["k"] == "answer"]
    assert rec[0] == {**rec[0], "text": "We built password-locked models.", "typed": True} and "audio" not in rec[0]
    assert "typed" not in rec[1] and rec[1]["audio"]
    for q in IDS[2:]:
        assert typed(q, "Another typed answer.").json()["heard"] is True
    assert c.get(f"/api/voice/session?sid={sid}").json()["phase"] == "done"
    assert c.post(f"/api/voice/typed?sid=nope&q={IDS[0]}", json={"text": "hi there"}).status_code == 404


def test_asks_again_rule():
    for said in ("What's the question?", "what is the question again", "Say it one more time.", "Huh?",
                 "Sorry, I didn't hear you.", "Repeat that, please.", "What did you just ask?", "Excuse me?", "Say again?",
                 "Um, sorry, what was the question again?",
                 "What do you mean by marginal?", "One more time, please.", "Okay sorry, can you repeat that?",
                 # said on the live site 2026-12-12, and recorded as an answer:
                 "Can you repeat the question? What was the question again?",
                 "Sorry, what? Can you repeat that?", "What was the question? Sorry, I didn't catch it.",
                 "Can I hear the question again?", "Pardon me?"):
        assert server.asks_again(said), said
    for said in ("We repeat each experiment three times with different seeds.",
                 "Sorry, I think the main risk is that the detector overfits to the password-locked models we build.",
                 "Interpretability.", "What pulled me in was a paper on sandbagging.", "I'd say again that cost matters most",
                 "Sandbagging, mostly. What do you mean is a good question for later, but the plan is six months of evals.",
                 "We run one more time after calibration.", "What do you mean by robustness guides our metric.",
                 "What pulled me in? Honestly a paper.", "Huh, good question: mostly the evals work.", "What matters is cost.",
                 "Can you repeat the question? Actually never mind, my plan is six months of detector work.", ""):
        assert not server.asks_again(said), said


def test_a_call_refused_by_one_limit_uses_up_none():
    server._spent.clear()
    for _ in range(2):
        assert server.spend("*", "t", 2)
    assert not server.spend_all(("me", "t", 5), ("*", "t", 2))
    assert server.room("me", "t", 1)   # mine untouched
    assert server.spend_all(("me", "t", 5), ("other", "t", 1)) and not server.room("other", "t", 1)
    server._spent.clear()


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


class Google:
    """Plays Google: a signing key of its own, whose public half the server is
    told to trust (accounts.CERTS_URL) for as long as `with Google() as g`."""

    def __enter__(self):
        import jwt
        from cryptography.hazmat.primitives.asymmetric import rsa
        self.jwt = jwt
        self.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(self.key.public_key()))
        self.file = Path(tempfile.mkdtemp(prefix="voice-google-")) / "jwks.json"
        self.file.write_text(json.dumps({"keys": [{**jwk, "kid": "test-1", "alg": "RS256", "use": "sig"}]}))
        acc = server.accounts
        self.old = acc.CLIENT_ID, acc.CERTS_URL, acc.COOKIE_SECURE
        acc.CLIENT_ID, acc.CERTS_URL, acc.COOKIE_SECURE = "test-client", self.file.as_uri(), False
        acc._keys.update(asked=0.0, fresh_until=0.0, keys={})
        return self

    def __exit__(self, *exc):
        acc = server.accounts
        acc.CLIENT_ID, acc.CERTS_URL, acc.COOKIE_SECURE = self.old
        acc._keys.update(asked=0.0, fresh_until=0.0, keys={})

    def credential(self, key=None, kid="test-1", alg="RS256", **claims):
        now = int(time.time())
        body = {"iss": "https://accounts.google.com", "aud": "test-client", "iat": now, "exp": now + 3600,
                "email_verified": True, **claims}
        return self.jwt.encode(body, key or self.key, algorithm=alg, headers={"kid": kid})

    def person(self, sub, email, name="Test Person"):
        """A browser of its own, signed in as this person."""
        b = TestClient(server.app, headers=WRITE)
        r = b.post("/api/auth/google", json={"credential": self.credential(sub=sub, email=email, name=name)})
        assert r.status_code == 200 and r.json() == {"user": {"name": name, "email": email}}, r.text
        return b


def test_sign_in_is_required():
    with Google() as g:
        anon = TestClient(server.app, headers=WRITE)
        assert anon.get("/api/config").json() == {"google_client_id": "test-client", "project": None}
        assert anon.get("/api/health").status_code == 200
        assert anon.get("/").status_code == 200   # the sign-in page itself
        # the sample page is public; with no funder there is no sample to show
        assert anon.get("/sample").status_code == 200 and anon.get("/api/sample").status_code == 404
        for r in (anon.get("/api/me"), anon.post("/api/voice/session"), anon.get("/api/voice/line?k=again"),
                  anon.get("/api/voice/session?sid=" + "a" * 32), anon.get("/api/voice/say?sid=" + "a" * 32 + "&m=intro"),
                  anon.post(f"/api/voice/answer?sid={'a' * 32}&q={IDS[0]}", files={"audio": ("a.wav", WAV, "audio/wav")})):
            assert r.status_code == 401, (r.request.url, r.status_code)
        a = g.person("sub-a", "a@example.org", "A Person")
        assert a.get("/api/me").json() == {"user": {"name": "A Person", "email": "a@example.org"}, "sitting": False,
                                           "reviewer": False}
        sid = a.post("/api/voice/session").json()["sid"]
        assert a.get("/api/me").json()["sitting"] is True
        (server.DATA / "sessions" / f"{sid}.jsonl").unlink()   # its log gone: nothing to go back to
        assert a.get("/api/me").json()["sitting"] is False
        assert a.post("/api/voice/session").json()["sid"] != sid
        assert a.get("/api/voice/project").status_code == 404   # not 411: the length rule is for sending a description only
        cookie = a.cookies.get(server.accounts.COOKIE)
        assert cookie and len(cookie) >= 40
        assert a.post("/api/auth/logout").json() == {"ok": True}
        assert a.get("/api/me").status_code == 401
        stolen = TestClient(server.app, headers=WRITE, cookies={server.accounts.COOKIE: cookie})
        assert stolen.get("/api/me").status_code == 401   # signing out ends the session on the server too
    assert c.get("/api/me").json() == {"user": None, "sitting": False, "reviewer": True}   # sign-in off again (local use)
    # No VOICE_EVALUATOR: every sitting asks questions.json, and none is written per project.
    assert c.post("/api/voice/project", json={"text": "x" * 400}).status_code == 404
    assert c.post("/api/auth/google", json={"credential": "x" * 30}).status_code == 404


def test_credentials_that_must_be_refused():
    from cryptography.hazmat.primitives.asymmetric import rsa
    with Google() as g:
        anon = TestClient(server.app, headers=WRITE)
        ok = dict(sub="sub-x", email="x@example.org")
        other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        now = int(time.time())
        bad = {
            "signed by someone else": g.credential(key=other, **ok),
            "for another site": g.credential(aud="another-client", **ok),
            "expired": g.credential(exp=now - 3600, iat=now - 7200, **ok),
            "not from Google": g.credential(iss="https://evil.example", **ok),
            "email not verified": g.credential(email_verified=False, **ok),
            "no email": g.credential(sub="sub-x"),
            "no subject": g.credential(email="x@example.org"),
            "unknown key": g.credential(kid="nope", **ok),
            "symmetric": g.jwt.encode({"iss": "https://accounts.google.com", "aud": "test-client", "iat": now,
                                       "exp": now + 3600, "email_verified": True, **ok}, "k" * 40, algorithm="HS256",
                                      headers={"kid": "test-1"}),
            "garbage": "not.a.token" + "x" * 20,
        }
        for why, cred in bad.items():
            r = anon.post("/api/auth/google", json={"credential": cred})
            assert r.status_code == 401 and server.accounts.COOKIE not in r.cookies, why
        assert anon.get("/api/me").status_code == 401
        # A write without the header is refused before anything else (a page on another site cannot add it).
        bare = TestClient(server.app)
        assert bare.post("/api/auth/google", json={"credential": g.credential(**ok)}).status_code == 403
        assert bare.post("/api/voice/session").status_code == 403
        assert bare.post("/api/auth/logout").status_code == 403
        old = dict(server.PER_HOUR_IP)
        server.PER_HOUR_IP["login"] = 0
        try:
            assert anon.post("/api/auth/google", json={"credential": g.credential(**ok)}).status_code == 429
        finally:
            server.PER_HOUR_IP.update(old)


def test_googles_keys_are_not_trusted_for_ever():
    acc = server.accounts
    with Google() as g:
        ok = dict(sub="sub-k", email="k@example.org")
        anon = TestClient(server.app, headers=WRITE)
        assert anon.post("/api/auth/google", json={"credential": g.credential(**ok)}).status_code == 200   # keys fetched
        acc.CERTS_URL = "file:///nonexistent/jwks.json"   # Google cannot be reached from here on
        now = time.time()
        acc._keys.update(asked=0.0, fresh_until=now - 60)   # just past their date: still within the grace
        assert anon.post("/api/auth/google", json={"credential": g.credential(**ok)}).status_code == 200
        acc._keys.update(asked=0.0, fresh_until=now - acc.KEY_GRACE - 60)   # long past it
        assert anon.post("/api/auth/google", json={"credential": g.credential(**ok)}).status_code == 401
        assert acc._keys["keys"] == {}


def test_a_sitting_belongs_to_one_person():
    with Google() as g:
        a, b = g.person("sub-1", "one@example.org"), g.person("sub-2", "two@example.org")
        s = a.post("/api/voice/session").json()
        sid = s["sid"]
        assert server._records(sid)[0]["user"] == server.accounts.owner(sid)
        # For anyone else the sitting does not exist: not to look at, hear, or answer.
        assert b.get(f"/api/voice/session?sid={sid}").status_code == 404
        assert b.get(f"/api/voice/say?sid={sid}&m=intro").status_code == 404
        assert b.post(f"/api/voice/answer?sid={sid}&q={IDS[0]}", files={"audio": ("a.wav", WAV, "audio/wav")}).status_code == 404
        assert c.get(f"/api/voice/session?sid={sid}").status_code == 401   # nor for someone not signed in
        assert a.get(f"/api/voice/say?sid={sid}&m=intro").status_code == 200
        r = a.post(f"/api/voice/answer?sid={sid}&q={IDS[0]}", files={"audio": ("a.wav", WAV, "audio/wav")}).json()
        assert r["heard"] is True and r["n"] == 1
        # The same person on another device (no sitting id of its own) gets the same sitting, where it stands.
        again = g.person("sub-1", "one@example.org")
        assert again.post("/api/voice/session").json() == {**s, "q": IDS[1], "n": 1}
        assert b.post("/api/voice/session").json()["sid"] != sid
        # Starting over is asked for, and is limited per person.
        fresh = a.post("/api/voice/session?fresh=1").json()
        assert fresh["sid"] != sid and fresh["n"] == 0
        assert a.post("/api/voice/session").json()["sid"] == fresh["sid"]
        assert a.get(f"/api/voice/session?sid={sid}").json()["n"] == 1   # the earlier one is still theirs
        assert a.post("/api/voice/session?fresh=1").status_code == 200
        assert a.post("/api/voice/session?fresh=1").status_code == 429   # 3 new ones an hour
        assert b.post("/api/voice/session?fresh=1").status_code == 200   # the limit is per person


def test_only_reviewers_read_interviews():
    sid = new()["sid"]
    answer(sid, IDS[0])
    routes = [("get", "/api/review/interviews"), ("get", f"/api/review/interview?sid={sid}"),
              ("get", f"/api/review/audio?sid={sid}&f=01-{IDS[0]}.wav"), ("post", f"/api/review/memo?sid={sid}")]
    server.REVIEWERS.clear()
    server.REVIEWERS.add("reviewer@example.org")
    try:
        with Google() as g:
            anon = TestClient(server.app, headers=WRITE)
            for how, path in routes:
                assert getattr(anon, how)(path).status_code == 401, path
            applicant = g.person("sub-x", "x@example.org", "X")
            for how, path in routes:
                assert getattr(applicant, how)(path).status_code == 403, path   # signed in is not enough
            assert applicant.get("/api/me").json()["reviewer"] is False
            r = g.person("sub-r", "reviewer@example.org", "R")
            assert r.get("/api/me").json()["reviewer"] is True
            rows = r.get("/api/review/interviews").json()["interviews"]
            row = next(x for x in rows if x["sid"] == sid)
            assert row["who"] is None and row["n"] == 1 and row["memo"] == "unavailable"   # sign-in was off when it began
            one = r.get(f"/api/review/interview?sid={sid}").json()
            assert one["questions"][0]["answer"]["text"] == server.FAKE_TEXT and one["questions"][1]["open"] is True
            assert one["memo"] == {"state": "unavailable"} and "criteria" not in one
            audio = r.get(f"/api/review/audio?sid={sid}&f={one['questions'][0]['answer']['audio']}")
            assert audio.status_code == 200 and audio.headers["content-type"] == "audio/wav"
            for f in ("../" + sid + ".jsonl", "project.txt", "memo.json", "01-x.exe", "1-q.wav"):
                assert r.get("/api/review/audio", params={"sid": sid, "f": f}).status_code == 404, f
            for bad in ("../../etc", "a" * 30):
                assert r.get("/api/review/interview", params={"sid": bad}).status_code == 404, bad
            # A sitting with no funder's questions has no memo to write.
            assert r.post(f"/api/review/memo?sid={sid}").status_code == 404
            assert TestClient(server.app).post(f"/api/review/memo?sid={sid}").status_code == 403   # no X-Requested-With
            assert r.get("/review").status_code == 200
    finally:
        server.REVIEWERS.clear()
    assert c.get("/api/review/interviews").status_code == 200   # sign-in off (local use): anyone


def test_page_is_served():
    r = c.get("/")
    assert r.status_code == 200 and "app.js" in r.text and "<script>" not in r.text   # no inline script: the CSP forbids it
    assert r.headers["cache-control"] == "no-cache"
    assert "script-src 'self' https://accounts.google.com/gsi/client" in r.headers["content-security-policy"]
    assert r.headers["x-frame-options"] == "DENY"
    assert c.get("/voice.js").status_code == 200 and c.get("/voice.css").status_code == 200
    assert c.get("/app.js").status_code == 200 and c.get("/app.css").status_code == 200
    assert c.get("/accounts.db").status_code == 404 and c.get("/accounts.py").status_code == 404
    assert c.get("/api/health").headers["cache-control"] == "no-store"
    assert c.get("/questions.json").status_code == 404   # the questions are not a file the page can read
    assert c.get("/openapi.json").status_code == 404


if __name__ == "__main__":
    tests = [(n, f) for n, f in sorted(globals().items()) if n.startswith("test_") and callable(f)]
    for name, fn in tests:
        fn()
        print("ok  ", name)
    print(f"{len(tests)} passed")
