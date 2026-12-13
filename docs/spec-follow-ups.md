# Spec: Del follows up on answers (crux graph)

Status: decisions signed off by Seth 2026-12-12. Pass 0 built. Pass 2 (memo + reviewer
page) built first, at Seth's call; pass 1 next.

## Goal

The interview reacts to what the applicant says. It digs into thin answers and
repeats a question when asked. Each answer leaves a note of what it showed for
the funder's criteria, and the memo is built from those notes.

## Decisions (Seth, 2026-12-12)

| Fork | Chosen | Not chosen |
|---|---|---|
| Model that reads answers and writes follow-ups | `gpt-6.2-sol` (same as the question writer) | a faster mini model |
| Follow-up not ready when Del's "thanks" ends | always wait for it, Del says "One moment" / "Still thinking" | wait at most 5 s, then move on |
| Depth | at most 1 follow-up per criterion (≤ 8 + 8 questions + warm-up and wrap-up) | 2 per criterion |
| Checked against | the write-up, the funder's posts, **and live web search** for neighbouring work | write-up + funder posts only |

What the last two choices cost: `gpt-6.2-sol` with web search can take
10–30 s. To keep pauses short, research runs **ahead of the applicant**:

- Web research doesn't depend on the answers, only on the write-up and the
  criterion: who works on this, what they found, and what the money is
  compared with.
- So at the start of the interview a background job researches every
  criterion, nearest first, and stores what it finds with its sources.
- After each answer, the call that writes the follow-up gets that research
  already done. It does not search, so only that one call (~5–10 s) sits
  between "thanks" and the next question.

## Pass 0: repeat the question (built)

- Before an utterance is counted as the answer, `asks_again()`
  (`voice/server.py`) checks whether it is a request. Examples: "What was the
  question?", "Sorry, could you repeat that?", "Pardon?", "Can you rephrase
  it?".
- The request has to open what was said (after "sorry", "um" …) and be nearly
  all of it. So "we run it one more time after calibration" still counts as an
  answer.
- When it is a request, nothing is recorded (the log gets a `k: "again"`
  record) and the question stays open. The page says "Of course. Here it is
  again." and then the question.
- A rephrase request gets the same words again for now. A reworded version is
  pass 1.
- Also from the review: rate limits are now all-or-nothing (`spend_all`). A call
  refused by the site-wide limit no longer uses up the person's own limit.
- Tests: `test_asking_for_the_question_again_*`, `test_asks_again_rule`,
  `test_a_call_refused_by_one_limit_uses_up_none`, browser Run E.

## Pass 1: the graph

Adapted from Delta Drills' `COURSE_RECIPE.md`:

- **Focus question:** "Is this applicant's project, as they can defend it out
  loud, above this funder's bar, and on which criteria is the evidence thin?"
- **Nodes:**
  - The 8 starting nodes are the criteria in `evaluators/<id>.json`. Each
    already has its written question.
  - A node carries `find_out` (the recipe's mastery claim) and
    `listening_for`: what tells a strong answer from a weak one (its
    diagnostic error).
  - A node is the unit of evidence.
- **Two kinds of link, kept apart as in the recipe:**
  - `follow-up`: a child node that depends on the parent's answer. It is
    asked straight after it, and at most 1 per criterion.
  - `bears-on`: this answer is also evidence for another criterion. It goes
    into the memo and never makes a question.
- **After each answer,** a background job reads the answer, the write-up, the
  funder's words for that criterion and the research already done for it.
  It returns:
  - an evidence note: what was observed, why it matters, another explanation
    for it, and a rating of `clear` / `thin` / `missing`;
  - `follow_up`: a question or none. The code checks it with the same rules as
    the written questions: at most 45 words, it asks something, and it never
    names the funder or the criterion;
  - `bears_on`: the other criteria this answer is evidence for;
  - a reworded version of the question, for "can you rephrase".
- **What gets asked next:**
  - The follow-up, if this criterion has none yet and the note asks for one.
  - Otherwise, the next criterion's question, which was written up front.
  - While the job runs, the page is told "not ready". It plays "One moment",
    then "Still thinking" every few seconds.
  - If the job fails, Del moves on to the next criterion, and the failure is
    logged.
- **The page never gets** the criterion, the notes, the research or the
  follow-up's text, only ids and audio, as now.

## Pass 2: evaluation and reviewer page (built, before pass 1)

Built from the answers directly, since the pass 1 notes do not exist yet
(`voice/memo.py`, `voice/static/review.*`, described in `voice/README.md`):

- After the last answer, a background thread writes the memo. For each
  criterion it gives a rating (clear / thin / missing / contradicted), the
  finding, quotes checked word for word, another reading, and what to ask. It
  also gives the closest published borderline case and web research whose
  links were checked against what the search returned.
- Seth's calls: layout B from the mockups (memo held left, answers and
  recordings right, stacked on a phone); no score and no fund / don't-fund
  line; reviewers = `VOICE_REVIEWERS`; answers visible as they land.
- The two "human only" items (integrity, fine scoring) are listed as left to a
  person, in the funder's words.
- Once pass 1 lands, the memo should read its evidence notes and `bears-on`
  links instead of re-reading every answer.

## Not in these passes

- Several funders at once.
- Scoring numbers. The funder says its own scoring is imprecise.
- Checking an applicant's integrity.

## Success criteria (pass 1)

- A thin answer (stand-in model) → the next question is that criterion's
  follow-up. A clear answer → the next criterion.
- No criterion gets a second follow-up.
- Model slow → the page waits and hears "One moment", and nothing is skipped.
  Model fails → it moves on.
- Every follow-up passes `question_writer.check()`, and nothing about
  criteria, notes or research reaches the page.
- Research for criterion k+1 is done before criterion k's answer ends
  (timed on the box with the real key).
- `scripts/check.sh` and the browser test pass.
