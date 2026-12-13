"""server.py with a funder (VOICE_EVALUATOR=ltff): sittings that ask questions of their own.
Without OpenAI (VOICE_FAKE=1) and in a throwaway data folder.

    voice/.venv/bin/python voice/tests/test_project.py
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

for name in ("GOOGLE_CLIENT_ID", "GOOGLE_CERTS_URL", "VOICE_COOKIE_SECURE"):
    os.environ.pop(name, None)   # sign-in off: test_server.py covers it
os.environ["VOICE_FAKE"] = "1"
os.environ["VOICE_EVALUATOR"] = "ltff"
os.environ["VOICE_DATA"] = tempfile.mkdtemp(prefix="voice-test-")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import server  # noqa: E402

WRITE = {"X-Requested-With": "del-voice"}
c = TestClient(server.app, headers=WRITE)
WAV = server._tone(0.2)
assert server.FUNDER, "run this file on its own: server.py reads VOICE_EVALUATOR once, when it is first imported"
EV, GENERAL = server.FUNDER
N = len(EV["criteria"])
IDS = ["warmup", *[f"q{i:02d}" for i in range(1, N + 1)], "anything-else"]
PROJECT = ("I want to find out whether a model that is deliberately underperforming on an evaluation can be "
           "told apart from one that is honestly weak, using only its outputs. I will build password-locked "
           "models as ground truth and test two detectors on them. Six months, $48,000.")


def answer(sid: str, q: str):
    return c.post(f"/api/voice/answer?sid={sid}&q={q}", files={"audio": ("answer.wav", WAV, "audio/wav")})


def stand_in(fn):
    """Run with `fn` in place of the model that writes the questions."""
    class With:
        def __enter__(self):
            self.real, server.written = server.written, fn

        def __exit__(self, *exc):
            server.written = self.real
    return With()


def about_my_project():
    """What the model would write: one question per criterion, in its own words and under its own names."""
    return [{"id": f"probe-{c['id']}", "stage": "Your project", "criterion": c["id"],
             "text": f"What did you decide about the {c['id']} side of the password-locked models?",
             "listening_for": "A specific decision, or only generalities."} for c in EV["criteria"]]


def fresh_limits():
    server._spent.clear()


def judge(sid: str, **over):
    """The reviewer's own call, which Del's memo is shown only after."""
    body = {"call": 2, "drivers": [EV["criteria"][0]["id"]], "why": "A clear first step.", "stances": {}, **over}
    return c.post(f"/api/review/judgment?sid={sid}", json=body)


def test_the_page_is_told_it_may_ask_for_the_project():
    limits = {"min": server.PROJECT_MIN, "max": server.PROJECT_MAX, "funder": EV["name"]}   # whose criteria: shown on the form
    assert c.get("/api/config").json() == {"google_client_id": "", "project": limits}


def test_the_shipped_general_questions_ask_every_criterion_once():
    assert sorted(q["criterion"] for q in GENERAL) == sorted(c["id"] for c in EV["criteria"])
    assert server.question_writer.check(GENERAL, EV) == []


def test_a_sitting_without_a_project_asks_the_funders_general_questions():
    fresh_limits()
    s = c.post("/api/voice/session").json()
    sid = s["sid"]
    assert s == {"sid": sid, "phase": "question", "q": "warmup", "n": 0, "total": N + 2}
    start = server._records(sid)[0]
    assert start["questions"] == IDS and start["evaluator"] == "ltff" and start["written"] == "general"
    assert [q["text"] for q in start["script"][1:-1]] == [q["text"] for q in GENERAL]
    assert {q["criterion"] for q in start["script"][1:-1]} == {c["id"] for c in EV["criteria"]}   # kept for the memo
    for i, q in enumerate(IDS):
        assert c.get(f"/api/voice/say?sid={sid}&m={q}").status_code == 200
        r = answer(sid, q).json()
        assert r["heard"] is True and r["n"] == i + 1 and r["q"] == (IDS[i + 1] if i + 1 < len(IDS) else None)
    assert c.get(f"/api/voice/session?sid={sid}").json()["phase"] == "done"
    assert [r["q"] for r in server._records(sid) if r["k"] == "answer"] == IDS


def test_a_project_gets_questions_written_about_it():
    fresh_limits()
    seen = []

    async def model(project):
        seen.append(project)
        return about_my_project()

    with stand_in(model):
        r = c.post("/api/voice/project", json={"text": f"  {PROJECT}\n"})
    assert r.status_code == 200, r.text
    s = r.json()
    sid = s["sid"]
    assert seen == [PROJECT]   # the model is given the description, trimmed
    assert s == {"sid": sid, "phase": "question", "q": "warmup", "n": 0, "total": N + 2}
    start = server._records(sid)[0]
    assert start["questions"] == IDS and start["written"] == "project" and start["project"] == "project.txt"
    assert (server.DATA / "sessions" / sid / "project.txt").read_text(encoding="utf-8") == PROJECT   # for the reviewer
    asked = {q["id"]: q for q in start["script"]}
    assert asked["q01"]["name"] == f"probe-{EV['criteria'][0]['id']}" and asked["q01"]["listening_for"]
    # Del says this sitting's own words, and never one ahead.
    order, n, words = server._place(sid)
    assert order == IDS and n == 0 and words["q01"] == about_my_project()[0]["text"]
    assert server._spoken(sid, "warmup") == server.QUESTIONS[0]["text"]
    assert server._spoken(sid, "intro") == server.SCRIPT["intro"].format(total=N + 2)   # Del counts this sitting's questions
    assert c.get(f"/api/voice/say?sid={sid}&m=q01").status_code == 404
    assert answer(sid, "warmup").json()["q"] == "q01"
    assert server._spoken(sid, "q01") == about_my_project()[0]["text"]


def test_nothing_about_what_a_question_tests_reaches_the_page():
    fresh_limits()

    async def model(project):
        return about_my_project()

    with stand_in(model):
        s = c.post("/api/voice/project", json={"text": PROJECT}).json()
    replies = [s, c.get(f"/api/voice/session?sid={s['sid']}").json(), answer(s["sid"], "warmup").json()]
    for reply in replies:
        text = json.dumps(reply)
        assert "probe-" not in text and "listening" not in text and "criterion" not in text and "decide" not in text
        for crit in EV["criteria"]:
            assert crit["id"] not in text, crit["id"]   # the ids the page sees are q01 …, not the writer's names


def test_the_list_shows_the_funder_and_a_line_of_each_project():
    fresh_limits()

    async def model(project):
        return about_my_project()

    with stand_in(model):
        sid = c.post("/api/voice/project", json={"text": "  " + PROJECT.replace(" ", "\n ", 3)}).json()["sid"]
    plain = c.post("/api/voice/session").json()["sid"]
    data = c.get("/api/review/interviews").json()
    assert data["funder"] == EV["name"]
    row = {x["sid"]: x for x in data["interviews"]}
    about = row[sid]["about"]
    assert about.endswith("\u2026") and len(about) <= server.ABOUT_MAX + 1 and "\n" not in about
    assert " ".join(PROJECT.split()).startswith(about[:-1])
    assert row[plain]["about"] is None


def test_an_application_keeps_its_short_answers_and_the_model_reads_them():
    fresh_limits()
    read = []

    async def model(project):
        read.append(project)
        return about_my_project()

    long = "https://example.org/paper?sig=" + "x" * 300   # a long address is kept whole: cut short it opens nothing
    links = long + "\n\n  not a link \n" + "\n".join(f"https://example.org/{i}" for i in range(9))
    with stand_in(model):
        form = {"text": PROJECT, "name": " Ada  Lovelace ", "title": "  Telling sandbagging\n apart ", "funding": "$48,000",
                "duration": "6 months", "links": links}
        sid = c.post("/api/voice/project", json=form).json()["sid"]
        bare = c.post("/api/voice/project", json={"text": PROJECT}).json()["sid"]
        # an answer that is too long starts nothing, and the model is not asked
        assert c.post("/api/voice/project", json={"text": PROJECT, "title": "x" * 141}).status_code == 422
    # one line each, above the description; a pasted line break does not make a heading of its own
    brief = "Project title: Telling sandbagging apart\nFunding requested: $48,000\nDuration: 6 months\n\n" + PROJECT
    assert read == [brief, PROJECT]
    row = {x["sid"]: x for x in c.get("/api/review/interviews").json()["interviews"]}
    assert (row[sid]["name"], row[sid]["title"], row[sid]["funding"]) == ("Ada Lovelace", "Telling sandbagging apart", "$48,000")
    assert (row[bare]["name"], row[bare]["title"], row[bare]["funding"]) == (None, None, None)
    one = c.get(f"/api/review/interview?sid={sid}").json()
    assert one["project"] == PROJECT   # the description as they wrote it; the short answers are beside it
    assert "Ada" not in read[0]   # their name is the reviewer's to see, not the model's to weigh
    assert one["application"] == {"name": "Ada Lovelace", "title": "Telling sandbagging apart", "funding": "$48,000",
                                  "duration": "6 months",
                                  "links": [long, "not a link", "https://example.org/0",
                                            "https://example.org/1", "https://example.org/2"]}
    assert len(one["application"]["links"]) == server.LINKS_MAX
    assert c.get(f"/api/review/interview?sid={bare}").json()["application"] is None
    # the memo is written from the same brief the questions were
    assert server._sitting(sid)["project"] == read[0] and server._sitting(bare)["project"] == PROJECT


def test_the_public_sample_is_a_whole_application_whose_memo_still_passes_the_memo_checks():
    assert c.get("/sample").status_code == 200   # the page; it asks for /api/sample
    d = c.get("/api/sample").json()
    assert d["sample"] is True and d["who"] is None and d["mine"] is None and d["done"] and d["n"] == d["total"] == len(IDS)
    assert d["application"]["name"] and d["project"] and d["funder"] == EV["name"]
    assert [q["id"] for q in d["questions"]] == IDS
    assert all(q["answer"]["typed"] and q["answer"]["audio"] is None for q in d["questions"])   # typed by us: no recording
    kept = d["memo"]
    assert kept["state"] == "ready" and kept["answers"] == len(IDS) and kept["model"]
    # The memo shipped is one the checks would still keep: every criterion rated once, every
    # quote word for word in the answer it names. (Its links were checked when it was written.)
    said = {q["id"]: q["answer"]["text"] for q in d["questions"]}
    sitting = {"project": d["project"], "questions": d["questions"], "answers": said}
    found = {r["url"] for r in kept["memo"]["research"]}
    problems, _ = server.memo.check(kept["memo"], EV, sitting, found, not_an_answer=server.asks_again)
    assert problems == [], problems
    # a sample file with a part missing or of the wrong kind, or another funder's, is no sample
    assert server._sample_ok(real := server.SAMPLE)
    for broken in ({k: v for k, v in real.items() if k != "answers"}, {**real, "memo": None}, {**real, "evaluator": "other"},
                   {**real, "questions": [{"id": "q01"}]}, {**real, "answers": {"q01": None}}, [], None):
        assert not server._sample_ok(broken), broken
    try:   # no sample: the page is told there is none
        server.SAMPLE = None
        assert c.get("/api/sample").status_code == 404
    finally:
        server.SAMPLE = real


def test_the_framework_is_the_funders_criteria_in_their_words():
    f = c.get("/api/review/framework").json()
    assert f["funder"] == EV["name"] and f["scale"] == [server.CALL_MIN, server.CALL_MAX]
    assert [x["id"] for x in f["criteria"]] == [x["id"] for x in EV["criteria"]]
    assert [x["asked"] for x in f["criteria"]] == [x["interview"] for x in EV["criteria"]]
    assert all(x["says"] and x["url"].startswith("http") for x in f["criteria"])
    assert len(f["human_only"]) == len(EV.get("human_only") or []) and f["cases"] == len(EV.get("cases") or [])


def test_reviewers_weigh_the_criteria_and_the_memo_follows():
    fresh_limits()
    ids = [x["id"] for x in EV["criteria"]]

    def put(criteria):
        return c.post("/api/review/framework", json={"criteria": criteria})

    def one():
        return c.get(f"/api/review/interview?sid={sid}").json()

    sid = c.post("/api/voice/session").json()["sid"]
    for q in IDS:
        answer(sid, q)
    assert wait_for(lambda: server._memo_file(sid).is_file()) and wait_for(lambda: not server._is_writing(sid))
    assert judge(sid).status_code == 200
    try:
        assert one()["memo"]["tune"] == {} and one()["memo"]["stale"] is False
        r = put({ids[0]: {"weight": "high", "looks_for": "  A result\n someone else could rerun. "},
                 ids[1]: {"weight": "ignore"}, ids[2]: {"weight": "normal"}})
        f = r.json()
        assert r.status_code == 200 and f["changed"]["t"], r.text
        assert [(x["weight"], x["looks_for"]) for x in f["criteria"][:3]] == [
            ("high", "A result someone else could rerun."), ("ignore", ""), ("normal", "")]
        assert [x["says"] for x in f["criteria"]] == [x["says"] for x in EV["criteria"]]   # the funder's words stay theirs
        tune = {ids[0]: {"weight": "high", "looks_for": "A result someone else could rerun."},
                ids[1]: {"weight": "ignore", "looks_for": ""}}
        assert server._tune() == tune
        got = one()
        assert got["memo"]["stale"] is True and len(got["criteria"]) == N   # the memo on the page was written before the change
        assert c.post(f"/api/review/memo?sid={sid}").status_code == 200
        assert wait_for(lambda: not server._is_writing(sid) and (server._read(server._memo_file(sid)) or {}).get("tune") == tune)
        got = one()["memo"]
        assert got["stale"] is False and got["tune"] == tune
        # the one set aside is not rated
        assert [x["criterion"] for x in got["memo"]["criteria"]] == [i for i in ids if i != ids[1]]
        for bad in ({"nope": {"weight": "high"}}, {i: {"weight": "ignore"} for i in ids}, {ids[0]: {"weight": "most"}},
                    {ids[0]: {"looks_for": "x" * (server.LOOKS_FOR_MAX + 1)}}):
            assert put(bad).status_code == 422, bad
        assert server._tune() == tune   # a refused change changes nothing
    finally:
        assert put({}).status_code == 200   # back to the funder's own, for the tests after this one
    assert c.get("/api/review/framework").json()["changed"] is None and server._tune() == {}
    assert one()["memo"]["stale"] is True   # and the memo written with their settings now says so
    fresh_limits()


def test_the_proposal_link_reaches_the_reviewer_who_rates_it_and_the_model_never_reads_it():
    fresh_limits()
    read = []

    async def model(project):
        read.append(project)
        return about_my_project()

    doc = "https://docs.google.com/document/d/abc123/edit"
    with stand_in(model):
        sid = c.post("/api/voice/project", json={"text": PROJECT, "proposal": f"  {doc}  "}).json()["sid"]
        bare = c.post("/api/voice/project", json={"text": PROJECT, "proposal": "docs.google.com/document/d/x"}).json()["sid"]
        # not a web address: nothing starts, and the model is not asked
        for bad in ("javascript:alert(1)", "my proposal", "https://", "https://example.org/my proposal"):
            assert c.post("/api/voice/project", json={"text": PROJECT, "proposal": bad}).status_code == 422, bad
    assert read == [PROJECT, PROJECT]   # the link is the reviewer's to open: Del does not read it
    server._desk_file("open").unlink(missing_ok=True)
    row = {x["sid"]: x for x in c.get("/api/review/interviews").json()["interviews"]}
    assert (row[sid]["proposal"], row[sid]["rating"]) == (doc, None)
    assert row[bare]["proposal"] == "https://docs.google.com/document/d/x"   # pasted without https://
    assert c.get(f"/api/review/interview?sid={sid}").json()["application"] == {"proposal": doc}
    # the reviewer's own rating of the document, theirs to change or take back
    rate = lambda n: c.post(f"/api/review/desk?sid={sid}", json={"rating": n})   # noqa: E731
    assert rate(4).json()["rating"] == 4
    assert {x["sid"]: x for x in c.get("/api/review/interviews").json()["interviews"]}[sid]["rating"] == 4
    assert c.post(f"/api/review/desk?sid={sid}", json={"note": "Clear plan."}).json()["rating"] == 4   # a note leaves it
    assert rate(6).status_code == 422 and rate(-1).status_code == 422
    assert rate(0).json()["rating"] is None
    assert c.get(f"/api/review/interview?sid={sid}").json()["desk"]["rating"] is None


def test_a_reviewers_notes_and_shortlist_are_their_own_and_in_their_order():
    def desk(sid, **body):
        return c.post(f"/api/review/desk?sid={sid}", json=body)

    server._desk_file("open").unlink(missing_ok=True)
    a, b = (c.post("/api/voice/session").json()["sid"] for _ in range(2))
    answer(a, IDS[0])
    assert c.get(f"/api/review/interview?sid={a}").json()["desk"] == {"note": "", "t": None, "rank": None, "of": 0,
                                                                     "rating": None}
    r = desk(a, note="  Strong pilot; check who takes over.  ", considering=True).json()
    assert (r["note"], r["rank"], r["of"]) == ("Strong pilot; check who takes over.", 1, 1) and r["t"]
    assert desk(b, considering=True).json()["rank"] == 2
    assert desk(b, move=-1).json()["rank"] == 1 and desk(b, move=-1).json()["rank"] == 1   # first stays first
    rows = {x["sid"]: x for x in c.get("/api/review/interviews").json()["interviews"]}
    assert (rows[a]["rank"], rows[a]["noted"], rows[b]["rank"], rows[b]["noted"]) == (2, True, 1, False)
    assert desk(a).json()["note"] == "Strong pilot; check who takes over."   # what is not sent does not change
    # Theirs alone: not in what the memo is written from, not on another reviewer's desk.
    assert "pilot" not in json.dumps(server._sitting(a)) and "pilot" not in json.dumps(server._records(a))
    assert server._on_desk(server._desk("r999"), a) == {"note": "", "t": None, "rank": None, "of": 0, "rating": None}
    assert desk(b, considering=False).json()["rank"] is None and desk(a).json() | {"t": 0} == {
        "note": "Strong pilot; check who takes over.", "t": 0, "rank": 1, "of": 1, "rating": None}   # the order closes up
    assert desk(a, note="  ").json()["note"] == ""   # emptied: the note is gone
    assert not next(x for x in c.get("/api/review/interviews").json()["interviews"] if x["sid"] == a)["noted"]
    assert desk("x" * 32).status_code == 404 and desk(a, move=2).status_code == 422
    assert desk(a, note="x" * (server.NOTE_MAX + 1)).status_code == 422
    assert desk(a, considering=False).status_code == 200
    server._desk_file("open").unlink(missing_ok=True)


def test_a_description_that_is_too_short_or_too_long_starts_nothing():
    fresh_limits()
    before = len(list((server.DATA / "sessions").glob("*.jsonl")))
    assert c.post("/api/voice/project", json={"text": "A grant."}).status_code == 422
    assert c.post("/api/voice/project", json={"text": " " * 500}).status_code == 422
    assert c.post("/api/voice/project", json={"text": "x" * (server.PROJECT_MAX + 1)}).status_code == 422
    assert c.post("/api/voice/project", json={}).status_code == 422
    assert c.post("/api/voice/project", content=b"x" * (8 * server.PROJECT_MAX + 1),
                  headers={"Content-Type": "application/json"}).status_code == 413
    bare = TestClient(server.app)   # no X-Requested-With: another site's page
    assert bare.post("/api/voice/project", json={"text": PROJECT}).status_code == 403
    assert len(list((server.DATA / "sessions").glob("*.jsonl"))) == before


def test_questions_that_cannot_be_written_start_nothing_and_say_so():
    fresh_limits()
    before = len(list((server.DATA / "sessions").glob("*.jsonl")))

    async def broken(project):
        raise server.question_writer.Unusable("the model's questions failed the checks twice")

    async def slow(project):
        await asyncio.sleep(5)

    with stand_in(broken):
        r = c.post("/api/voice/project", json={"text": PROJECT})
    assert r.status_code == 503 and "checks" not in r.text   # the reason is logged, not shown
    real, server.WRITE_S = server.WRITE_S, 0.05
    try:
        with stand_in(slow):
            assert c.post("/api/voice/project", json={"text": PROJECT}).status_code == 503
    finally:
        server.WRITE_S = real
    assert len(list((server.DATA / "sessions").glob("*.jsonl"))) == before


def test_someone_who_may_not_start_an_interview_does_not_get_questions_written():
    fresh_limits()
    calls = []

    async def model(project):
        calls.append(1)
        return about_my_project()

    for _ in range(server.PER_HOUR_ALL["session"]):   # the hour's new interviews, all used
        assert server.spend("*", "session", server.PER_HOUR_ALL["session"])
    with stand_in(model):
        assert c.post("/api/voice/project", json={"text": PROJECT}).status_code == 429
    assert calls == [] and server.room("*", "write", 1)   # the model was not called, and no writing was used up
    fresh_limits()
    assert server.room("x", "session", 1) and server.spend("x", "session", 1) and not server.room("x", "session", 1)
    fresh_limits()


def test_the_description_is_on_disk_before_the_sitting_is_anyones():
    fresh_limits()
    real = server.accounts.add_sitting
    seen = []

    def spy(sid, uid):
        seen.append((server.DATA / "sessions" / sid / "project.txt").read_text(encoding="utf-8"))
        seen.append(server._records(sid)[0]["written"])

    server.accounts.add_sitting = spy
    try:
        sid = server._begin({"id": 7}, server._own(about_my_project()), keep={"project.txt": PROJECT}, written="project")
    finally:
        server.accounts.add_sitting = real
    assert seen == [PROJECT, "project"] and server._records(sid)[0]["user"] == 7


def test_writing_is_limited_per_hour():
    fresh_limits()
    calls = []

    async def model(project):
        calls.append(1)
        raise RuntimeError("down")

    with stand_in(model):
        limit = server.PER_HOUR_USER["write"]
        codes = [c.post("/api/voice/project", json={"text": PROJECT}).status_code for _ in range(limit + 2)]
    assert codes == [503] * limit + [429, 429]
    assert len(calls) == limit   # past the limit the model is not called
    fresh_limits()


def test_a_sitting_begun_before_questions_were_written_still_runs_on_questions_json():
    fresh_limits()
    sid = server._begin(None)   # as sittings were logged before: ids only, no questions of its own
    old = [q["id"] for q in server.QUESTIONS]
    assert "script" not in server._records(sid)[0]
    where = c.get(f"/api/voice/session?sid={sid}").json()
    assert where == {"sid": sid, "phase": "question", "q": old[0], "n": 0, "total": len(old)}
    assert answer(sid, old[0]).json()["q"] == old[1]
    assert server._spoken(sid, old[1]) == server.QUESTIONS[1]["text"]


def test_a_funder_that_cannot_be_served_stops_the_server_from_starting():
    real = server.EVALUATOR_ID
    try:
        for name in ("../ltff", "no-such-funder"):
            server.EVALUATOR_ID = name
            try:
                server._funder()
            except (RuntimeError, OSError, server.question_writer.Unusable):
                continue
            raise AssertionError(f"{name!r} was accepted")
        server.EVALUATOR_ID = ""
        assert server._funder() is None
    finally:
        server.EVALUATOR_ID = real


def wait_for(cond, seconds=10.0):
    end = time.time() + seconds
    while time.time() < end:
        if cond():
            return True
        time.sleep(0.05)
    return False


def test_the_memo_is_written_when_the_interview_ends_and_reviewers_see_it():
    fresh_limits()
    sid = c.post("/api/voice/session").json()["sid"]
    for q in IDS[:2]:
        answer(sid, q)
    one = c.get(f"/api/review/interview?sid={sid}").json()   # live: answers as they land
    assert one["memo"]["state"] == "none" and one["n"] == 2 and not one["done"]
    assert [q["criterion"] for q in one["questions"][1:-1]] == [q["criterion"] for q in GENERAL]
    assert one["questions"][1]["criterion_name"] and one["questions"][1]["listening_for"]
    assert len(one["criteria"]) == N and one["cases"] and one["human_only"]
    for q in IDS[2:]:
        answer(sid, q)
    assert wait_for(lambda: server._memo_file(sid).is_file()), "the memo was not written"
    assert judge(sid).status_code == 200
    one = c.get(f"/api/review/interview?sid={sid}").json()
    assert one["done"] and one["memo"]["state"] == "ready" and one["memo"]["answers"] == len(IDS)
    assert [x["criterion"] for x in one["memo"]["memo"]["criteria"]] == [x["id"] for x in EV["criteria"]]
    row = next(x for x in c.get("/api/review/interviews").json()["interviews"] if x["sid"] == sid)
    assert row["memo"] == "ready" and row["done"] and row["kind"] == "general"
    assert not any(r["k"].startswith("memo") for r in server._records(sid))   # the log is the interview's alone
    # Written again on request; one at a time.
    real = server.memo.write
    gate = threading.Event()

    def slow(*a, **kw):
        gate.wait(5)
        return real(*a, **kw)

    server.memo.write = slow
    try:
        assert c.post(f"/api/review/memo?sid={sid}").json()["state"] == "writing"
        assert c.post(f"/api/review/memo?sid={sid}").json()["state"] == "writing"
        assert server.start_memo(sid) is False
    finally:
        gate.set()
        server.memo.write = real
    assert wait_for(lambda: not server._is_writing(sid))


def test_a_memo_that_fails_says_so_and_keeps_the_earlier_one():
    fresh_limits()
    sid = c.post("/api/voice/session").json()["sid"]
    real = server.memo.write

    def broken(*a, **kw):
        raise server.question_writer.Unusable("the memo failed the checks twice")

    server.memo.write = broken
    try:
        for q in IDS:
            answer(sid, q)
        assert wait_for(lambda: server._memo_file(sid, failed=True).is_file())
        assert wait_for(lambda: c.get(f"/api/review/interview?sid={sid}").json()["memo"]["state"] == "failed")
    finally:
        server.memo.write = real
    c.post(f"/api/review/memo?sid={sid}")
    assert wait_for(lambda: c.get(f"/api/review/interview?sid={sid}").json()["memo"]["state"] == "ready")
    assert not server._memo_file(sid, failed=True).exists()
    assert judge(sid).status_code == 200
    server.memo.write = broken
    try:
        c.post(f"/api/review/memo?sid={sid}")
        assert wait_for(lambda: server._memo_file(sid, failed=True).is_file() and not server._is_writing(sid))
        m = c.get(f"/api/review/interview?sid={sid}").json()["memo"]
        assert m["state"] == "ready" and m["failed"] is True   # the earlier memo, marked
    finally:
        server.memo.write = real


def test_a_memo_begun_mid_interview_is_written_again_once_it_ends():
    fresh_limits()
    sid = c.post("/api/voice/session").json()["sid"]
    answer(sid, IDS[0])
    real = server.memo.write
    gate, sizes = threading.Event(), []

    def slow(ev, ask, sitting, **kw):
        sizes.append(len(sitting["answers"]))
        if len(sizes) == 1:
            gate.wait(5)
        return real(ev, ask, sitting, **kw)

    server.memo.write = slow
    try:
        assert c.post(f"/api/review/memo?sid={sid}").json()["state"] == "writing"
        for q in IDS[1:]:
            answer(sid, q)   # the last one cannot start a second writer
        gate.set()
        assert wait_for(lambda: not server._is_writing(sid))
    finally:
        server.memo.write = real
    assert sizes == [1, len(IDS)]
    assert judge(sid).status_code == 200
    assert c.get(f"/api/review/interview?sid={sid}").json()["memo"]["answers"] == len(IDS)


def test_an_old_repeat_request_recorded_as_an_answer_is_left_out_and_written_once():
    """Interviews from before the repeat fix logged "can you repeat that?" as an answer."""
    fresh_limits()
    sid = c.post("/api/voice/session").json()["sid"]
    for q in IDS[:-1]:
        answer(sid, q)
    server._append(sid, {"k": "answer", "q": IDS[-1], "text": "Sorry, can you repeat the question?", "t": time.time()})
    real, calls = server.memo.write, []

    def counted(ev, ask, sitting, **kw):
        calls.append(sorted(sitting["answers"]))
        assert kw["not_an_answer"] is server.asks_again
        return real(ev, ask, sitting, **kw)

    server.memo.write = counted
    try:
        assert c.post(f"/api/review/memo?sid={sid}").json()["state"] == "writing"
        assert wait_for(lambda: not server._is_writing(sid))
        time.sleep(0.3)   # a second write would have begun by now
    finally:
        server.memo.write = real
    assert calls == [sorted(IDS[:-1])], calls   # once, and without the request


def test_the_reviewer_judges_before_the_memo_is_sent():
    fresh_limits()
    sid = c.post("/api/voice/session").json()["sid"]
    answer(sid, IDS[0])
    assert judge(sid).status_code == 409   # not finished: nothing to judge yet
    for q in IDS[1:]:
        answer(sid, q)
    assert wait_for(lambda: server._memo_file(sid).is_file())
    one = c.get(f"/api/review/interview?sid={sid}").json()
    assert one["memo"] == {"state": "ready", "hidden": True} and one["mine"] is None and one["scale"] == [-5, 5]
    assert c.post(f"/api/review/memo?sid={sid}").json().keys() == {"state", "hidden"}   # nor through "write it again"
    assert wait_for(lambda: not server._is_writing(sid))
    row = next(x for x in c.get("/api/review/interviews").json()["interviews"] if x["sid"] == sid)
    assert row["judged"] is False
    ids = [x["id"] for x in EV["criteria"]]
    for bad in ({"call": 6}, {"call": -6}, {"drivers": []}, {"drivers": ids[:3]}, {"drivers": ["made-up"]},
                {"why": "   "}, {"why": ""}, {"stances": {"made-up": "supports"}}, {"stances": {ids[0]: "great"}}):
        assert judge(sid, **bad).status_code == 422, bad
    r = judge(sid, call=-3, drivers=[ids[1], ids[1], ids[2]][:2], why="  Thin plan.  ", stances={ids[0]: "concern"})
    assert r.status_code == 200, r.text
    mine = r.json()
    assert mine["call"] == -3 and mine["drivers"] == [ids[1]] and mine["why"] == "Thin plan."
    assert mine["stances"] == {ids[0]: "concern"}
    assert judge(sid, call=4).status_code == 409   # once only
    one = c.get(f"/api/review/interview?sid={sid}").json()
    assert one["mine"] == mine and one["memo"]["state"] == "ready" and one["memo"]["memo"]["criteria"]
    assert next(x for x in c.get("/api/review/interviews").json()["interviews"] if x["sid"] == sid)["judged"] is True
    assert json.loads(server._judgment_file(sid).read_text())["open"] == mine   # beside the recordings, not in the log
    assert not any(r["k"].startswith("judg") for r in server._records(sid))


def test_the_final_call_comes_after_the_memo_and_leaves_the_first_as_it_was():
    fresh_limits()
    final = lambda sid, **over: c.post(f"/api/review/final?sid={sid}", json={"call": 1, "why": "Memo was fair.", **over})   # noqa: E731
    early = c.post("/api/voice/session").json()["sid"]
    answer(early, IDS[0])
    assert final(early).status_code == 409   # no memo to have read
    sid = c.post("/api/voice/session").json()["sid"]
    for q in IDS:
        answer(sid, q)
    assert wait_for(lambda: server._memo_file(sid).is_file())
    assert wait_for(lambda: not server._is_writing(sid))
    assert final(sid).status_code == 409   # first call first
    first = judge(sid, call=3).json()
    for bad in ({"call": 6}, {"call": -6}, {"why": "   "}, {"why": ""}, {"why": "x" * 1001}):
        assert final(sid, **bad).status_code == 422, bad
    r = final(sid, call=-1, why="  The budget does not add up.  ")
    assert r.status_code == 200, r.text
    mine = r.json()
    assert {k: v for k, v in mine.items() if k != "final"} == first   # the first call is untouched
    assert mine["final"]["call"] == -1 and mine["final"]["why"] == "The budget does not add up."
    assert final(sid, call=2).status_code == 409   # once only
    assert judge(sid, call=0).status_code == 409   # and the first still cannot move
    assert c.get(f"/api/review/interview?sid={sid}").json()["mine"] == mine


def test_memos_are_limited_per_hour():
    fresh_limits()
    sid = c.post("/api/voice/session").json()["sid"]
    answer(sid, IDS[0])
    real = server.memo.write
    server.memo.write = lambda *a, **kw: real(*a, **kw)
    try:
        for _ in range(server.PER_HOUR_REVIEWER["memo"]):
            assert c.post(f"/api/review/memo?sid={sid}").status_code == 200
            assert wait_for(lambda: not server._is_writing(sid))
        assert c.post(f"/api/review/memo?sid={sid}").status_code == 429
        server._spent.clear()
        for _ in range(server.PER_HOUR_ALL["memo"]):   # the site-wide limit stops the automatic ones too
            assert server.spend("*", "memo", server.PER_HOUR_ALL["memo"])
        done = c.post("/api/voice/session").json()["sid"]
        for q in IDS:
            answer(done, q)
        assert not server._is_writing(done) and not server._memo_file(done).exists()
        assert c.get(f"/api/review/interview?sid={done}").json()["memo"]["state"] == "none"   # a reviewer can write it
    finally:
        server.memo.write = real
    fresh_limits()


if __name__ == "__main__":
    tests = [(n, f) for n, f in sorted(globals().items()) if n.startswith("test_") and callable(f)]
    for name, fn in tests:
        fn()
        print("ok  ", name)
    print(f"{len(tests)} passed")
