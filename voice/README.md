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
| `static/app.js`, `app.css` | the page around the orb: the sign-in screen, the name and "Sign out" |
| `Dockerfile`, `../deploy/` | the image and how it gets to the box |
| `questions.json` | the script: intro, outro, acknowledgements, fixed lines, the questions in order |
| `static/voice.js` | the loop, the microphone, cutting in, the orb |
| `static/voice.css` | the orb screen; Delta Drills' tokens, light and dark |
| `tests/test_server.py` | the server without OpenAI: `.venv/bin/python tests/test_server.py` |
| `tests/orb.test.cjs` | the page in headless Chrome with a fake microphone: `node tests/orb.test.cjs` (needs `playwright-core` and Google Chrome) |
| `data/` (gitignored) | `accounts.db`, `sessions/<id>.jsonl` (the log), `sessions/<id>/NN-<question>.webm` (the recordings), `tts/` (voiced lines, cached) |

## Rules it keeps

- **The server owns the words.** The page asks for audio by id (`/say?m=`, `/line?k=`) and
  uploads recordings. It never sends text to be spoken, and never receives a question or a
  transcript as text. A question can be heard only once it is the open one: no listening
  ahead.
- **The log is the state.** Where a sitting stands is replayed from its JSONL log. A
  sitting keeps the question order it started with, so editing `questions.json` never moves
  one that is under way (a question removed from the script is dropped from it).
- **The recording is kept beside the transcript**, because transcribers mishear (see
  `PLAN.md`) and a reviewer must be able to check.
- **Not an answer:** silence, "um", or the transcriber handing back its own prompt or Del's
  question. Del says "Sorry, I didn't catch that" and listens again.
- **Limits:** speech calls are capped per sitting and overall per hour, as are new sittings
  and newly voiced lines (a line is voiced once and then served from disk), so an open page
  cannot run up the OpenAI bill.

## Not there yet

- **Nobody can read the answers yet except on the box.** There is no evaluator screen: the
  transcripts and recordings are files under `~/ai-interviewer/data/sessions/`.
- **No way for a person to delete their account or their recordings** from the page.
- **One server process only.** The log, the locks and the hourly counts live in one
  process; several workers would each allow the full limits and could both accept an answer
  to the same question. Move the state to a database before running more than one.
- **No follow-up questions and no scoring.** The questions are the nine scripted ones from
  the mockup. The transcript is stored; nothing reads it yet.
- **Pausing mid-answer drops that partial answer**; the question is asked again.
- Not tried on a real phone. Delta Drills' notes apply: an open microphone can make the
  phone play Del a little quieter.
