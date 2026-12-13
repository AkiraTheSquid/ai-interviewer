# What to take from Delta Drills

High-level map of the Delta Drills (DD) parts the interviewer can reuse, from a read of DD's
READMEs and module docs on 2026-12-11. Paths are in the DD repo:
backend = `This-Directory-Only/backend/app/`, frontend = `Local_Deployed_Shared/`.

Not checked: how cleanly each module lifts out. `concept_tutor/` is ~20k lines and its modules
import each other and the course-pack format, so "reuse" below means "port this design and the
core functions", not "copy the folder".

## Reuse

| Layer | DD source | What it gives the interviewer | Change needed |
|---|---|---|---|
| Conversation state | `concept_tutor/ledger.py`, `session.py`, `flow.py`, `router.py` | Append-only JSONL log per person; phase machine; everything (transcript, evidence, beliefs) replayed from the log; answers streamed over SSE. `session.visible()` is the one filter that keeps hidden material (reference answers, rubric) from the person. | New phases: upload → processing → project elicitation → interview → results. |
| Next-question choice | `concept_tutor/planner.py`, `explore.py`, `diagnosis.py`, `information.py`, `answer_times.py` | Pure "next move" picker. Staged explore broad → ranked probes → confirm. Probes ranked by expected entropy reduction per minute of answer time; stops when every node is confident enough. | DD has no time budget; the interview has a hard 30–60 min clock. Graph is per applicant, not authored ahead. |
| Question bank + generated questions | `concept_tutor/pack.py`, `question_gen.py`, `question_quality.py`, `question_shape.py` | Pack format (concepts, edges, questions with targets). A generation harness: write candidates → shape check → blind solve by a second model → near-copy check → quality judge; a question goes live only if every check passes. | Run the harness in the processing step on the applicant's own materials. The predefined bank is a normal pack. |
| Free-text grading | `concept_tutor/grade/` (`passes.py`, `grader.py`, `assess.py`) | Judge asked structured questions in passes: A = stance, accuracy, misconception per concept, without the reference; B = rubric points with the reference; C = relations between concept pairs. Raw judgments are stored and grades are recomputed from them, so a rubric change re-grades history for free. | DD's judge is TypeSafe Jev (outside service, daily spend cap). Keep it or swap in another judge behind the same pass shapes. |
| Reply safety | `concept_tutor/guard.py`, `followup.py`, `nonanswer.py`, `broad_steps.py` | One rule per judge call on every model-written reply: grounded, doesn't leak the hidden rubric, doesn't obey injected text, conduct. Follow-up on an incomplete answer that can't give the answer away. Fast "I don't know" and spoken slips count as no evidence. Broad questions asked one part per turn. | Mostly as is. Injection guard matters more here (applicants are motivated to game it). |
| Person model | `concept_tutor/evidence.py`, `beliefs.py`, `facets.py`, `prior.py`, `placement.py`, `joint.py`; `belief_hier.py` | Ledger → versioned evidence rows → P(known) per concept via log-likelihood-ratio evidence with guess/slip by question format. Two facets per concept: DO vs EXPLAIN. Prior from outside evidence, capped so a direct answer is still required. Hierarchical prior (person → course → section → concept). Exact joint posterior over prerequisite-consistent states. | `prior.py` is the CV/proposal hook: documents set a prior, the interview has to confirm it. EXPLAIN facet is the one the interview mostly measures. |
| Voice | `concept_tutor/speech.py`, `oral.py`, `phone.py`; frontend `conceptual/tutor/voice_mode.js`, `dictate.js` | Which questions can be asked aloud, TTS/STT, full-screen spoken loop, delivery measures (fillers, pace). Pattern: strong model writes the questions ahead, fast model only asks them live. | Interview questions need follow-ups on the spot, which DD's voice loop only does in a limited way. |
| Chat frontend | `conceptual/tutor/study.js`, `study_view.js`, `study_free.js`, `study_meter.js`; `del-rail/`; `styles/` tokens | The thread UI, SSE reader, message → element builders, answer clock, Del sidebar and face, design tokens. The mockup already uses the tokens and Del. | Strip lesson, MC, XP and course chrome. |
| Results graph | `concept-graph/`, `conceptual/tutor/kg_bridge.js`, `practice/focus-end.js` | Knowledge-graph view and an end screen (learned / not ready / next steps). | Needs "applicant graph vs target graph" overlay and % match; new. |
| Plumbing | `auth.py` + Google sign-in, `conceptual/provider.py` + `limits.py`, per-folder `watch.py` checks | Sign-in, one door to the chat model with a per-user quota, the check-script habit. | AIS-Match already runs FastAPI + Google sign-in on the AWS box; same recipe. |

## Leave behind

Lessons and worked examples, FSRS memory and review scheduling, XP and daily goals, the drill
ladder and code runner, notebook kernels, course access/invite rules, the contributor publish
path, study groups.

## New, nothing in DD to copy

- **Project elicitation:** turning uploads + the first minutes of conversation into a model of
  what the project is.
- **Per-applicant target graph:** DD's graph is authored ahead of time; here it is built during
  processing. Open design question (see `PLAN.md`): fixed evaluator graph of cruxes and research
  skills with a generated project subgraph attached, or fully generated.
- **Evaluator's mental model:** the rubric / cruxes the answers are judged against.
- **Time-boxed stop rule** and choosing questions under a clock.
- **Evaluator memo** and comparing applicants whose questions differ.
- **Gaming signals** (LLM-assisted answers).
- **Proposal help inside the conversation** without the system writing the proposal.

The research prompt for the open parts is `research/2026-12-11-deep-research-prompt.md`.
