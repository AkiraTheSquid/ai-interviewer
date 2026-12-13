"""memo.py: the checks a memo must pass before a reviewer sees it. No OpenAI.

    voice/.venv/bin/python voice/tests/test_memo.py
"""

from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import memo  # noqa: E402
from question_writer import Unusable  # noqa: E402

EV = json.loads((Path(__file__).resolve().parents[1] / "evaluators" / "ltff.json").read_text())
IDS = [c["id"] for c in EV["criteria"]]
SAID = ("We built password-locked models as ground truth, and the detector caught eleven of twelve. "
        "Nobody else has published a test like this.")
SITTING = {"project": "Detecting sandbagging from outputs alone.",
           "questions": [{"id": "q01", "text": "What did you find?", "criterion": IDS[0], "listening_for": "A result."},
                         {"id": "q02", "text": "What next?"}],
           "answers": {"q01": SAID}}
FOUND = {"https://example.org/paper?utm_source=x#top", "https://arxiv.org/abs/2401.00001/"}


def good() -> dict:
    return {
        "headline": "A narrow, testable project with one strong result.",
        "proposal": "Tell sandbagging apart from weakness using outputs only.",
        "criteria": [{"criterion": cid, "rating": "clear" if i == 0 else "missing",
                      "finding": "f", "rival": "r", "ask_next": "a?",
                      "evidence": [{"q": "q01", "quote": "the detector caught eleven of twelve"}] if i == 0 else []}
                     for i, cid in enumerate(reversed(IDS))],
        "closest_case": {"case": 0, "alike": "a", "unlike": "u"},
        "research": [{"criterion": IDS[0], "finding": "Close prior work ([example.org](https://example.org/paper)).",
                      "url": "https://example.org/paper", "title": "Paper"},
                     {"criterion": IDS[0], "finding": "Made up.", "url": "https://nowhere.example/x", "title": "X"}],
        "ask_next": ["How was the threshold picked?", "", "Who checked it?"],
    }


def test_a_good_memo_is_kept_in_the_funders_order_with_unverified_links_dropped():
    problems, kept = memo.check(good(), EV, SITTING, FOUND)
    assert problems == [], problems
    assert [c["criterion"] for c in kept["criteria"]] == IDS
    assert [r["url"] for r in kept["research"]] == ["https://example.org/paper"]   # same link, other spelling
    assert kept["research"][0]["finding"] == "Close prior work."                     # inline citation cleaned off
    assert kept["dropped"] == [{"url": "https://nowhere.example/x", "title": "X"}]
    assert kept["ask_next"] == ["How was the threshold picked?", "Who checked it?"]


def test_a_quote_must_be_in_the_answer_word_for_word():
    for quote, why in [("the detector caught all twelve", "not in the answer"),
                       ("caught eleven", "under"),
                       ("caught twelve of eleven models", "not in the answer")]:
        m = good()
        m["criteria"][-1]["evidence"] = [{"q": "q01", "quote": quote}]
        problems, _ = memo.check(m, EV, SITTING, FOUND)
        assert any(why in p for p in problems), (quote, problems)
    m = good()   # punctuation and case are not the words
    m["criteria"][-1]["evidence"] = [{"q": "q01", "quote": "Ground truth; and THE detector"}]
    assert memo.check(m, EV, SITTING, FOUND)[0] == []


def test_a_quote_must_come_from_an_answered_question():
    m = good()
    m["criteria"][-1]["evidence"] = [{"q": "q02", "quote": "the detector caught eleven of twelve"}]
    assert any("has no answer" in p for p in memo.check(m, EV, SITTING, FOUND)[0])


def test_a_rating_other_than_missing_needs_a_quote():
    m = good()
    m["criteria"][-1]["rating"] = "thin"   # the last one has no quote
    assert any("no quote" in p for p in memo.check(m, EV, SITTING, FOUND)[0])


def test_every_criterion_rated_once_and_nothing_else():
    m = good()
    m["criteria"].pop()
    assert f"criterion {IDS[0]!r} is not rated" in memo.check(m, EV, SITTING, FOUND)[0]
    m = good()
    m["criteria"].append(copy.deepcopy(m["criteria"][0]))
    assert any("rated twice" in p for p in memo.check(m, EV, SITTING, FOUND)[0])
    m = good()
    m["criteria"][0]["criterion"] = "made-up"
    assert any("not one of the funder's criteria" in p for p in memo.check(m, EV, SITTING, FOUND)[0])
    m = good()
    m["criteria"][0]["rating"] = "great"
    assert any("rating must be" in p for p in memo.check(m, EV, SITTING, FOUND)[0])


def test_the_closest_case_must_be_one_of_the_funders():
    m = good()
    m["closest_case"]["case"] = len(EV["cases"])
    assert any("closest_case" in p for p in memo.check(m, EV, SITTING, FOUND)[0])


def test_case_numbers_never_reach_the_reviewer():
    m = good()
    m["closest_case"]["unlike"] = "Unlike Case 6, there is one person; closer to case #2 in cost."
    m["headline"] = "In this case 12 months is long. Cases 99 is not a case. Like CASE 3 and case 4."
    m["criteria"][-1]["finding"] = "Close to Case 0."
    problems, kept = memo.check(m, EV, SITTING, FOUND)
    assert problems == [], problems
    six = " ".join(EV["cases"][6]["what"].split()[:6])
    assert kept["closest_case"]["unlike"].startswith(f"Unlike the “{six}…” case, there is one person")
    assert "case #2" not in kept["closest_case"]["unlike"] and "Case 6" not in kept["closest_case"]["unlike"]
    # 12 and 99 are no such cases: left as written
    assert kept["headline"].startswith("In this case 12 months is long. Cases 99 is not a case. Like the \u201c")
    assert "CASE 3" not in kept["headline"] and "case 4" not in kept["headline"]
    assert "Case 0" not in kept["criteria"][0]["finding"]
    assert kept["closest_case"]["case"] == 0


def test_asking_for_the_question_again_is_not_evidence():
    said = "Sorry, can you repeat the question? Oh okay. " + SAID
    sitting = {**SITTING, "answers": {"q01": said}}
    m = good()
    m["criteria"][-1]["evidence"] = [{"q": "q01", "quote": "can you repeat the question"}]

    def asks(t):
        return memo._plain(t) in ("can you repeat the question", "sorry can you repeat the question")

    assert any("not evidence" in p for p in memo.check(m, EV, sitting, FOUND, asks)[0])
    m["criteria"][-1]["evidence"] = [{"q": "q01", "quote": "password-locked models as ground truth"}]
    assert memo.check(m, EV, sitting, FOUND, asks)[0] == []


def test_material_puts_the_applicant_between_markers_and_skips_unanswered():
    text = memo.material(EV, SITTING)
    head, rest = text.split("=== APPLICANT MATERIAL ===")
    assert SAID not in head and SAID in rest and "What next?" not in text
    assert rest.rstrip().endswith("=== END OF APPLICANT MATERIAL ===")


def test_write_sends_a_bad_draft_back_once_then_gives_up():
    calls = []

    def ask(instructions, text, schema):
        calls.append(text)
        return (good() if len(calls) == 2 else {"headline": ""}), FOUND

    assert memo.write(EV, ask, SITTING)["headline"].startswith("A narrow")
    assert len(calls) == 2 and "YOUR LAST MEMO COULD NOT BE USED" in calls[1] and "headline is empty" in calls[1]
    calls.clear()
    try:
        memo.write(EV, lambda *a: ({"headline": ""}, set()), SITTING)
        raise AssertionError("two bad drafts must fail")
    except Unusable as err:
        assert "twice" in str(err)
    try:
        memo.write(EV, ask, {**SITTING, "answers": {}})
        raise AssertionError("nothing answered: no memo")
    except Unusable:
        pass


def test_the_reviewers_weighing_reaches_the_model_and_a_criterion_set_aside_is_not_rated():
    tune = {IDS[0]: {"weight": "high", "looks_for": "A result someone else could rerun."},
            IDS[1]: {"weight": "ignore", "looks_for": ""}}
    assert memo.adjusted(EV, {}) is EV   # nothing changed: the funder's own
    ev = memo.adjusted(EV, tune)
    assert [c["id"] for c in ev["criteria"]] == [i for i in IDS if i != IDS[1]]
    # the funder's words stay the funder's
    assert "weight" not in EV["criteria"][0] and ev["criteria"][0]["says"] == EV["criteria"][0]["says"]
    head = memo.material(ev, SITTING).split("=== APPLICANT MATERIAL ===")[0]   # the reviewers' note is not the applicant's
    assert "the reviewers also look for: A result someone else could rerun." in head
    assert head.count("importance to the reviewers: high") == 1 and f"- id: {IDS[1]}\n" not in head
    assert "reviewers" not in memo.material(EV, SITTING).split("=== APPLICANT MATERIAL ===")[0].lower()
    # A memo is held to the criteria the reviewers kept: rating one they set aside fails, leaving it out passes.
    problems, _ = memo.check(good(), ev, SITTING, FOUND)
    assert any(IDS[1] in p for p in problems), problems
    less = {**good(), "criteria": [c for c in good()["criteria"] if c["criterion"] != IDS[1]]}
    problems, kept = memo.check(less, ev, SITTING, FOUND)
    assert problems == [] and [c["criterion"] for c in kept["criteria"]] == [i for i in IDS if i != IDS[1]], problems


def test_the_reviewers_reference_lists_carry_their_sources():
    assert all(x["url"].startswith("https://") for x in memo.criteria(EV) + memo.cases(EV) + memo.human_only(EV))
    assert [c["id"] for c in memo.criteria(EV)] == IDS


if __name__ == "__main__":
    tests = [(n, f) for n, f in sorted(globals().items()) if n.startswith("test_") and callable(f)]
    for name, fn in tests:
        fn()
        print("ok  ", name)
    print(f"{len(tests)} passed")
