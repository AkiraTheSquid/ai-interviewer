# ai-interviewer

## About

**Del** is an AI voice pre-interviewer for grant applicants, built for the Mangrove
Grantmaking 50x hackathon (Track B).

Reviewers get piles of written proposals and little signal about the person behind each one.
Del gives every applicant a short spoken interview before a reviewer spends time on them, so
the reviewer can hear how the applicant thinks in their own words. Del asks and summarises;
a person makes the decision.

- **Live site:** https://ais-match.44-194-42-25.sslip.io
- **A sample memo, no sign-in needed:** https://ais-match.44-194-42-25.sslip.io/sample

### How it works

For the applicant:

1. Sign in with Google and agree to the consent screen.
2. Fill in a short application: name, project title, description, funding, duration, and an
   optional link to a written proposal (for example a Google Doc).
3. Del writes ten questions about that project from the funder's own criteria and asks them
   aloud. The applicant answers aloud; each answer is recorded and transcribed.

For the evaluator (reviewers are listed by email on the server; nobody else can open these pages):

1. **Applications** lists every interview. From the table the reviewer can open the written
   proposal and give it their own rating, 1 to 5.
2. On one application the reviewer reads and plays the answers, then records **their own
   judgment first**, on the funder's scale of -5 to +5.
3. Only then is **Del's memo** shown: criterion by criterion, each point backed by the
   applicant's own quoted words, with where the reviewer and Del differ. The reviewer then
   gives a final call. Del gives no overall score.
4. Reviewers can keep **private notes**, star applications into a **Considering** list in
   their own order, and adjust the **Evaluation framework** (how much each criterion matters
   and what they look for), which Del's memos then follow.

The criteria come from the Long-Term Future Fund's public posts. This is a prototype: it is
not run by the fund, and using it is not an application to the fund.

### What is in this repo

The working app is `voice/` (a FastAPI server and plain HTML/CSS/JS pages), published with
`deploy/deploy.sh`. `bash scripts/check.sh` runs the tests and checks. The rest is planning,
research, call transcripts and earlier mockups from the hackathon.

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
