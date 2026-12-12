# AI interviewer: product plan (from the 2026-12-11 calls)

Distilled from the two Seth / Aditi calls in `transcripts/`. Where the calls left something
open, it is listed under "Open questions", not decided here.

## What it is

An AI interviewer for grant applicants (Mangrove "Grantmaking 50x", Track B: improving
evaluation of projects). It replaces "send in a write-up" with a conversation that is harder
to fake with an LLM, and it helps the applicant shape their proposal while it evaluates them.

- **Track A** = finding people / growing teams for projects.
- **Track B** = improving evaluation of projects. ← this project
- **Track C** = supporting people once they have a grant.

Judging criteria (same as the past round): clarity of communication, rigor of analysis,
likelihood to advance AI safety.

## Why

- Written proposals are easy to generate with an LLM; the population of "desperate to get
  approved" applicants is much larger than the experts, and LLM polish hides real expertise.
- Thought-process questions ("how did you handle edge cases", "what tipped that decision")
  are harder to fake than standard ones.
- The interview is a filter before the expensive human interview, not a replacement for it.
  It cuts cheating down; it does not eliminate it (real-time cheating tools exist).
- Incentive alignment: the applicant gets something too. The interview calibrates its
  questions to them, teaches them what evaluators want, and can change their project for
  the better.

See `research/2026-12-11-grantmaking-strategy-report.html` for the evidence review
(grantmaker time is the bottleneck; the AI should ask, never write; AI-polished text loses
signal; structured interviews predict better than unstructured ones).

## Flow

1. **Upload.** Resume / CV, proposal draft, project write-up, past work. Nothing written yet
   is fine. ("I have nothing written yet" path.)
2. **Processing.** The system takes time here to read the materials and generate the
   deep, project-specific questions with a strong (slow) model, so the live part can be fast.
3. **Interview, one sitting.** Starts from the applicant's own project, then goes deeper into
   their thought process (decisions, edge cases, failure conditions), then moves to the
   conceptual questions the project requires and the questions an evaluator would ask.
   Backend routes the applicant to the subset of the question graph that fits their proposal
   (like Delta Drills traversing a knowledge graph).
   - Conversational, not obviously a test; the applicant should not feel each question is
     a scored item.
   - Text and voice. Voice gives more of the real thought process.
4. **End: applicant screen.**
   - Their knowledge graph vs the target knowledge graph for the project, with % match.
   - A list of concepts to follow up on and learn.
5. **End: evaluator memo.** A separate memo with the score and the same results, sent to the
   evaluator (e.g. by email). Its own screen in the demo.
6. **Later:** applicants who pass go to a real human interview (harder to cheat, expensive).

## Question design

- Two kinds: **predefined** questions (things any evaluator would ask, fast) and
  **generated** questions (project-specific, made ahead of time during processing).
- Seth's doubt (23:12): a fully predetermined question bank may not work, because a project
  can fall outside every bucket. Needs routing + generation.
- Two applicants with the same knowledge graph can still differ; comparing their
  answers/thought process is what distinguishes them.

## Voice: the latency problem

- A natural voice conversation needs fast replies; fast models are dumb.
- Knowing the evaluators' context needs a pipeline (several calls to strong models) → delay.
- Delta Drills' answer, reusable here: a strong model writes the questions ahead of time
  (slow), and a fast audio model only asks them live.
- Transcription errors are real (the call's own transcriber invented a swear word Aditi
  never said), so voice answers need care before scoring.

## Open questions

- How does it end? Fixed length; Seth suggested 30 min, range up to 1 hour.
- Pause allowed? Aditi: no, one sitting. Seth unsure.
- Predetermined question graph vs fully generated, and how to route a novel project.
- Why don't funders interview today? There may be a reason (cost, scale) worth finding out.
- Whether applicants are motivated by the "it helps you" side.

## Who does what (as of 2026-12-11 23:20)

- **Aditi:** frontend: mockups of the full flow (upload → interview → results → evaluator memo).
  Current mockup: `mockup/del-pre-interview.html` (scripted, no model connected).
- **Seth:** deep research on existing AI interview platforms + ITS knowledge → backend design.
