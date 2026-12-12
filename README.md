# ai-interviewer

AI pre-interview for grant applicants (Mangrove Grantmaking 50x hackathon, Track B).
The applicant uploads what they have, then has a conversation with "Del" that evaluates how
they think and helps them shape the proposal. Ends with a knowledge-graph comparison for the
applicant and a scored memo for the evaluator.

Status: planning + frontend mockups, and one real piece: the voice interview in `voice/` (asks the scripted questions aloud, records and transcribes the answers; no follow-ups or scoring yet). It is live at https://ais-match.44-194-42-25.sslip.io behind "Continue with Google" (the address the AIS-Match app had).

## What's here

| path | what |
|---|---|
| `PLAN.md` | Product plan distilled from the 2026-12-11 calls: flow, question design, voice latency, open questions, who does what |
| `voice/` | The interview by voice, for real: one orb, Del asks aloud, the applicant answers aloud, answers are recorded and transcribed. FastAPI server + one page, ported from Delta Drills' voice mode. See `voice/README.md` to run it. |
| `deploy/` | Publishing `voice/` to the Lightsail box: `deploy/deploy.sh` (see `voice/README.md`, "Publishing") |
| `mockup/del-pre-interview.html` | Clickable frontend mockup (upload → reading → 5-stage interview → summary, voice mode, interview map). Scripted questions, no model. Open it in a browser. |
| `mockup/2026-12-12-grant-intelligence.html` | "Delta Drills Grant Intelligence" prototype, single-file build saved 2026-12-12 (evaluator lenses, cruxes, hybrid interview stages, proposal refinement, independent vs assisted evidence, transfer, multi-lens memo). Open it in a browser. |
| `research/2026-12-12-backend-research-notes-message.md` | Message to Seth (2026-12-12): assessment-science findings for the backend (hybrid structured-adaptive interviews, transfer, dynamic assessment phases, ECD, evaluator lenses + crux-driven question selection, BKT limits) with paper links |
| `research/2026-12-11-grantmaking-strategy-report.html` | Deep-research report: where the grantmaking bottleneck is, prior art, why "AI asks, never writes", option comparison, validation plan |
| `research/2026-12-12-adaptive-pre-interviews-evidence-and-design.md` | Deep-research report: evidence on AI-run interviews, existing interviewer software, assessment science, and a proposed design for the adaptive assessment model |
| `research/2026-12-12-mirroring-a-grant-evaluator.md` | Deep-research report: how well a model can reproduce one evaluator's judgment vs expert consensus, and the "several evaluator lenses" recommendation |
| `transcripts/2026-12-11-2216-aditi-ai-evaluation.txt` | Call: evaluation ideas, cheating, voice, Mangrove tracks, past winning applications |
| `transcripts/2026-12-11-2311-aditi-frontend-plan.txt` | Call: the flow end to end, how it ends, results screen, evaluator memo, split of work |

Live copy of the mockup (Claude artifact, shared by link):
https://claude.ai/artifact/PnWvrukPPJkBs1Kmih4Cjo

## Working on the mockup

Edit `mockup/del-pre-interview.html` directly; it is one self-contained file (HTML + CSS + JS,
only external request is Google Fonts). Colours and the Del face come from Delta Drills'
design tokens.
