# voice/ — the interview by voice

One screen with one orb. Del asks a question aloud, the applicant answers aloud, the
answer is transcribed and kept, Del asks the next one. No text of the questions or of
the answers is ever on the page.

Ported from Delta Drills' voice mode as of its PR #28 ("Audio only: push-to-talk, seek
while paused, no blink, phone-first"): `conceptual/tutor/voice_mode.js`,
`styles/conceptual/voice.css`, `concept_tutor/speech.py`, `speech_router.py`. Only the orb
screen was taken. Left behind: the audiobook player (scrubber, speed, ⏮ ⏭), lessons,
exercises on/off, asking Del mid-lesson, grading and feedback, the question text under
the orb.

This is the first real (not simulated) piece of the interviewer. It is not yet wired into
`mockup/del-pre-interview.html` (whose questions it asks) or the Grant Intelligence
prototype: their voice modes are scripted and stay as they are.

**Live:** https://ais-match.44-194-42-25.sslip.io — "Continue with Google", then the orb.
(The address is the one the AIS-Match app had; see "Sign-in" for why it is kept.)

## Run it

```bash
cd voice
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
echo 'OPENAI_API_KEY=sk-...' > .env        # gitignored
.venv/bin/python server.py                 # http://127.0.0.1:8930
```

Open http://127.0.0.1:8930 and tap the orb. `?new=1` starts a new sitting (the browser
otherwise resumes the one it has). A microphone needs `localhost` or HTTPS.

Without an OpenAI key: `VOICE_FAKE=1 .venv/bin/python server.py` plays a tone for every
line and accepts any recording.

Run like this there is no sign-in: the orb is shown at once and a sitting is known by its
id alone. That is for one person on localhost only.

## Sign-in

On the live site the only way in is "Continue with Google" (ported from the AIS-Match
app). Google's script draws the button and hands the page a signed credential; the server
checks the signature, that it was issued for this site's client, that it has not expired
and that the email is verified, then sets a session cookie (30 days, HttpOnly). The
account is the Google account, not the email address. No password is ever seen or kept.

- Sign-in is on when `GOOGLE_CLIENT_ID` is set (it is, in `deploy/compose.yml`). Then
  every `/api/voice/...` call needs a session, and a sitting can be reached only by the
  person it belongs to: for anyone else it does not exist.
- One interview per person: signing in on another device carries on the same sitting.
  `?new=1` starts another (three new ones an hour per person).
- The Google client is the one Delta Drills signs in with (so Google's pop-up shows that
  app's name). The site's address has to be one of that client's allowed JavaScript
  origins; `https://ais-match.44-194-42-25.sslip.io` already is, which is why the site
  lives at that address. To move it: Google Cloud console → APIs & Services → Credentials
  → that client → add the new address under "Authorized JavaScript origins", then change
  `URL` in `deploy/deploy.sh` and the name in the front Caddyfile.
- Anyone with a Google account can sign in. What they can spend is bounded by the limits
  below.

## Publishing (the Lightsail box)

    deploy/deploy.sh             build the image here, load it on the box, switch to it
    deploy/deploy.sh --rollback  back to the release before (image + its compose.yml)
    deploy/deploy.sh --setup     first time: also writes ~/ai-interviewer/env on the box

A publish only counts once the site answers from outside, refuses a visitor who is not
signed in, and OpenAI accepts the key on the box; otherwise it goes back by itself. On the
box everything is under `~/ai-interviewer` (container `ai-interviewer`, see the top of
`deploy/deploy.sh`). `data/` there holds people's recorded answers and transcripts: it is
readable only by the container's user.

First time on the box (done 2026-12-12): `deploy/deploy.sh --setup`, then in
`~/stack/Caddyfile` point the site's block at the container as in
`deploy/front.Caddyfile.snippet`, check it and reload:

    docker exec stack-caddy-1 caddy validate --config /etc/caddy/Caddyfile
    docker exec stack-caddy-1 caddy reload --config /etc/caddy/Caddyfile

then `deploy/deploy.sh` once more for the outside check. The AIS-Match containers that
had the address before are stopped, not removed; their data is in `~/ais-match`.

## The questions

Without `VOICE_EVALUATOR` every interview asks `questions.json`, in order. With it
(`VOICE_EVALUATOR=ltff`, as `deploy/compose.yml` sets it) the questions come from a funder:

- `evaluators/ltff.json` is what one funder has said in public that it looks for: 8 criteria,
  each with the funder's own words and the link, plus what an interview cannot test. Built
  from public posts; not written or endorsed by the fund.
- `question_writer.py` has a model write one spoken question per criterion, then checks the
  result itself (every criterion asked once, the funder and the criterion never named, short
  enough to say). A draft that fails goes back once; a second failure is an error.
- Before a new interview the page asks for a description of the project ("Your project").
  `POST /api/voice/project` writes the questions about that project (10 to 30 s) and starts
  the interview on them. Skipped, the interview asks the general set
  (`evaluators/ltff.questions.json`, written once the same way).
- Either way Del opens with his own first question and closes with his own last one.
- What each question tests and what to listen for are kept in the sitting's log for the
  memo. The page gets neither, and the ids it sees are `q01` … .

Try the writer alone: `.venv/bin/python question_writer.py evaluators/ltff.json --proposal my-project.txt`.

What the checks cannot see: a question that gives its criterion away in other words. Read a
new general set before shipping it.

## The memo and the reviewer's page

When a funder's interview ends, `memo.py` writes a memo in the background (`gpt-6.2-sol`
with web search, about a minute). For each of the funder's criteria it gives a rating
(clear / thin / missing / contradicted), what the answers showed, the applicant's own words
as evidence, another way to read them, and what a person should ask next. It also gives the
closest of the funder's published borderline cases and what the web search found about
neighbouring work. There is no score and no fund / don't-fund line: the funder says its
own scoring "lacks precision except at levels close to the funding threshold".

Code checks every memo before a reviewer sees it, and sends a failing draft back once:

- every criterion rated exactly once;
- every quote word for word in the answer it names (case and punctuation aside), at least
  three words long;
- any rating but *missing* has a quote;
- a web finding is kept only if its link is one the search actually returned. Others are
  dropped, and the memo says how many.

**Who reads it:** `/review`, for the Google accounts listed in `VOICE_REVIEWERS` on the box
(comma-separated, never in the repo). With sign-in off (local use) anyone may. Reviewers
see every interview, live as answers land or finished, each answer's transcript and
recording, and the memo held beside them; *Q3* in the memo jumps to that answer. A reviewer
can write a memo early from the answers so far, or write it again. Memos are limited per
hour (`PER_HOUR_REVIEWER`, `PER_HOUR_ALL`), at most three are written at once, and a memo
begun mid-interview is written again from every answer once the interview ends. The memo
lives in `data/sessions/<id>/memo.json` (or `memo-failed.json`), never in the log.

## What the applicant does

| When | Orb | Tap on the orb |
|---|---|---|
| Before starting | full colour, ▶ | start |
| Del is asking | moves with Del's voice | answer now (and go *live*, below) |
| Your turn (after a beep) | bright, moves with your voice | I'm done |
| Working | dim, breathing | nothing |
| Paused / an error | grey, ▶ | go on |

- A turn also ends after 4 s of quiet. 45 s with nothing said pauses the sitting.
- The round button at the bottom pauses. Hiding the page pauses too.
- **Push to talk, then live.** The microphone is closed while Del talks and opens only for
  the answer. Tapping the orb while Del asks makes the sitting live (a ring around the
  orb): the microphone then stays open and talking over Del cuts in, with the words you cut
  in with kept as the start of the answer. Pausing ends live.
- If an upload fails, the recorded answer is held and sent again on the next tap. The
  question is not asked twice.
- One line under the orb says the state ("Listening…", "One moment…", "Paused"). It never
  shows a question or an answer.

## Files

| path | what |
|---|---|
| `server.py` | FastAPI: the sitting (an append-only log), text-to-speech, transcription, limits, and the static page |
| `accounts.py` | Google sign-in, sessions, whose sitting is whose (one small SQLite file) |
| `static/app.js`, `app.css` | the page around the orb: the sign-in screen, "Your project", the name, "New interview" and "Sign out" |
| `question_writer.py` | an evaluator file → the questions, written by a model and checked |
| `memo.py` | one interview → the reviewer's memo, written by a model with web search and checked |
| `static/review.html`, `review.js`, `review.css` | the reviewer's page (`/review`): every interview, and one with its memo |
| `evaluators/ltff.json`, `ltff.questions.json` | the funder's criteria in its own words; the general questions written from them |
| `Dockerfile`, `../deploy/` | the image and how it gets to the box |
| `questions.json` | the script: intro, outro, acknowledgements, fixed lines, the questions in order |
| `static/voice.js` | the loop, the microphone, cutting in, the orb |
| `static/voice.css` | the orb screen; Delta Drills' tokens, light and dark |
| `tests/test_server.py` | the server without OpenAI: `.venv/bin/python tests/test_server.py` |
| `tests/test_project.py` | the server with a funder: sittings with questions of their own |
| `tests/test_question_writer.py` | the question writer with a stand-in model |
| `tests/test_memo.py` | the memo's checks |
| `tests/orb.test.cjs` | the page in headless Chrome with a fake microphone: `node tests/orb.test.cjs` (needs `playwright-core` and Google Chrome) |
| `data/` (gitignored) | `accounts.db`, `sessions/<id>.jsonl` (the log, with the sitting's own questions), `sessions/<id>/NN-<question>.webm` (the recordings), `sessions/<id>/project.txt` (the applicant's description), `sessions/<id>/memo.json` (the memo), `tts/` (voiced lines, cached) |

## Rules it keeps

- **The server owns the words.** The page asks for audio by id (`/say?m=`, `/line?k=`) and
  uploads recordings. It never sends text to be spoken, and never receives a question or a
  transcript as text. A question can be heard only once it is the open one: no listening
  ahead.
- **The log is the state.** Where a sitting stands is replayed from its JSONL log. A
  sitting keeps the question order it started with, so editing `questions.json` never moves
  one that is under way (a question removed from the script is dropped from it). A sitting
  with questions of its own carries their words in its log, and nothing moves it.
- **The recording is kept beside the transcript**, because transcribers mishear (see
  `PLAN.md`) and a reviewer must be able to check.
- **Not an answer:** silence, "um", or the transcriber handing back its own prompt or Del's
  question. Del says "Sorry, I didn't catch that" and listens again.
- **Limits:** speech calls are capped per sitting and overall per hour, as are new sittings
  and newly voiced lines (a line is voiced once and then served from disk), so an open page
  cannot run up the OpenAI bill.

## Not there yet

- **Every reviewer sees every interview.** There is one funder and one list of reviewers;
  nothing yet splits interviews by funder or round.
- **No way for a person to delete their account or their recordings** from the page.
- **One server process only.** The log, the locks and the hourly counts live in one
  process; several workers would each allow the full limits and could both accept an answer
  to the same question. Move the state to a database before running more than one.
- **No follow-up questions yet** (`docs/spec-follow-ups.md`, pass 1). The memo reads the
  answers only after the interview, and is not seen by the applicant.
- **An old interview's memo uses the funder's criteria as they are now.** The sitting keeps
  its questions, not a copy of the criteria; change a criterion's id and older interviews
  lose that row of the memo.
- **Pausing mid-answer drops that partial answer**; the question is asked again.
- Not tried on a real phone. Delta Drills' notes apply: an open microphone can make the
  phone play Del a little quieter.
