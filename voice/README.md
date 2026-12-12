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
| `questions.json` | the script: intro, outro, acknowledgements, fixed lines, the questions in order |
| `static/voice.js` | the loop, the microphone, cutting in, the orb |
| `static/voice.css` | the orb screen; Delta Drills' tokens, light and dark |
| `tests/test_server.py` | the server without OpenAI: `.venv/bin/python tests/test_server.py` |
| `tests/orb.test.cjs` | the page in headless Chrome with a fake microphone: `node tests/orb.test.cjs` (needs `playwright-core` and Google Chrome) |
| `data/` (gitignored) | `sessions/<id>.jsonl` (the log), `sessions/<id>/NN-<question>.webm` (the recordings), `tts/` (voiced lines, cached) |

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

- **No sign-in.** A sitting is known only by its unguessable id, and the server listens on
  localhost. Put sign-in in front before it goes on a public address.
- **One server process only.** The log, the locks and the hourly counts live in one
  process; several workers would each allow the full limits and could both accept an answer
  to the same question. Move the state to a database before running more than one.
- **No follow-up questions and no scoring.** The questions are the nine scripted ones from
  the mockup. The transcript is stored; nothing reads it yet.
- **Pausing mid-answer drops that partial answer**; the question is asked again.
- Not tried on a real phone. Delta Drills' notes apply: an open microphone can make the
  phone play Del a little quieter.
