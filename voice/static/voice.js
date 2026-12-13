/* ================================================================
   DEL'S VOICE INTERVIEW — the whole interview by voice, on one screen
   with one orb and no text of the questions or of what was said.

   Ported from Delta Drills' voice mode (conceptual/tutor/voice_mode.js as
   of PR #28, "Audio only: push-to-talk, seek while paused, no blink ..."),
   the orb screen only: no player, no scrubber, no lessons, no grading.

   The loop, all of it driven by the server (voice/server.py):
     Del SAYS the question            (the orb moves with Del's voice)
     → beep → you TALK                (the orb moves with your voice)
     → 4 s of quiet, or a tap on the orb, ends your turn
     → the recording goes to POST /answer (transcribed and kept there)
     → a short "Thanks." → the next question … → "That was the last one."

   🔴 THE PAGE NEVER SENDS TEXT TO BE SPOKEN, and never receives the
   questions or the transcript as text. It asks for audio by id
   (/say?m=, /line?k=). The server owns the words.

   Taps: orb before anything = start; orb while Del asks = skip to your
   turn; orb while you talk = done; orb when paused / after an error = go
   on. ‖ pauses. The page must stay open: a web page cannot listen with
   the screen locked, so it holds a screen wake lock and pauses when hidden.

   PUSH TO TALK, THEN LIVE (PR #28; Seth, 2026-12-08: "I don't want it to
   automatically listen to you ... if you press the button, then and only
   then it interrupts it ... but then it turns into a real-time
   conversation where it's always listening"). The microphone is closed
   while Del talks and opens only for your answer, after the beep. Tapping
   the orb while Del asks makes the sitting `live` (a ring shows it): from
   then on the microphone stays open and talking over Del cuts in, the
   words you cut in with kept as the start of your answer. ‖ (or hiding
   the page) ends live.

   NO BLINKING (PR #28): "One moment…" only after 300 ms of real waiting;
   the same state is never redrawn; the caption keeps its space.

   A recorded answer whose upload failed is held and sent again on the
   next tap: nobody answers the same question twice because of the network.
   ================================================================ */
(() => {
  const BASE = "/api/voice";
  const SID_KEY = "del_voice_sid";
  const SILENCE_MS = 4000;      // quiet after speech that ends your turn (room to think mid-answer)
  const WAIT_SPEECH_MS = 45000; // nothing said at all → pause
  const MAX_ANSWER_MS = 360000; // the server's MAX_AUDIO_BYTES holds ~8 min
  const TICK_MS = 50;
  const LOUD = 0.04;            // a clear voice, even in the first 300 ms (the noise sample)
  const CUT_MS = 300;           // this much of your voice over Del stops it
  const CUT_GAP_MS = 200;       // a longer quiet than this and the count starts over
  const ARM_MS = 1000;          // after a cut-in by voice: quiet needed before the next message can be cut
  const ECHO0 = 1;              // mic level / Del's level assumed before any is measured: high, so it learns DOWN
  const THINK_MS = 300;         // waiting longer than this shows "One moment…"
  const IDLE = ["ready", "paused", "error", "nomic"];   // a tap starts or goes on

  class Stop extends Error {}
  let run = 0;            // bumped to cancel the running loop: every await re-checks it
  let ui = null;          // the screen
  let ctx = null, outAn = null, micAn = null;
  let current = null;     // {stop} of the sound or recording in progress
  let skip = false;       // a tap asked to skip the rest of what is being said
  let wake = null, level = 0;
  let mic = null;         // {stream, src}: open for an answer; for the whole sitting once live
  let cut = null;         // cutting in on what is being said now (cutTick)
  let barged = null;      // a recording begun by cutting in on a question: the answer, already started
  let echo = ECHO0, roomFloor = 0.01, carry = false;   // carry: the last message was cut by voice
  let live = false;       // the orb was pressed over Del: the mic stays open and talking cuts in, until ‖
  let fresh = false;      // ?new=1: ask for a new sitting instead of my latest one
  let step = null;        // what Del is saying: "intro" | "question" | "ack" | "outro"
  let greeted = false;    // the intro was said on this page load
  let held = null;        // {q, blob}: an answer recorded but not yet taken by the server
  let sid = null;
  const audio = new Map();   // path → Promise<AudioBuffer>

  const alive = (t) => { if (t !== run) throw new Stop(); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const enc = encodeURIComponent;

  // --- server ------------------------------------------------------------------
  /* Every write carries the header the server asks for (a page on another site
     cannot add it). A 401 = signed out meanwhile: the page around the orb is told. */
  const api = async (path, opts) => {
    const o = opts ? { ...opts, headers: { ...(opts.headers || {}), "X-Requested-With": "del-voice" } } : undefined;
    const r = await fetch(BASE + path, o);
    if (r.status === 401) window.dispatchEvent(new Event("delvoice:signedout"));
    return r;
  };
  const fail = (res) => Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  const store = (v) => { try { v ? localStorage.setItem(SID_KEY, v) : localStorage.removeItem(SID_KEY); } catch (_) { /* private window */ } };

  /* Where this sitting is; a new sitting when there is none (or it is gone). */
  async function sitting() {
    if (sid) {
      const r = await api(`/session?sid=${enc(sid)}`);
      if (r.ok) return r.json();
      if (r.status !== 404) throw fail(r);
      sid = null;
      held = null;
    }
    // Signed in, the server hands back my sitting (also on another device) unless I asked to start over.
    const r = await api("/session" + (fresh ? "?fresh=1" : ""), { method: "POST" });
    if (!r.ok) throw fail(r);
    fresh = false;
    const s = await r.json();
    sid = s.sid;
    store(sid);
    return s;
  }

  // --- sound -------------------------------------------------------------------
  function sound(path) {
    if (!audio.has(path)) {
      const p = api(path).then(async (r) => {
        if (!r.ok) throw fail(r);
        return ctx.decodeAudioData(await r.arrayBuffer());
      });
      p.catch(() => audio.delete(path));   // a failed fetch is fetched again next time
      audio.set(path, p);
    }
    return audio.get(path);
  }
  const sayPath = (m) => `/say?sid=${enc(sid)}&m=${enc(m)}`;

  function play(buf) {
    return new Promise((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(outAn);
      src.onended = () => { if (current?.src === src) current = null; resolve(); };
      current = { src, stop: () => { try { src.stop(); } catch (_) { /* not started */ } } };
      src.start();
    });
  }

  /* Soft sine notes with a quick attack: the turn-taking earcons. */
  function tone(notes, dur, gain) {
    const t0 = ctx.currentTime + 0.01;
    for (const [f, at] of notes) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(f, t0 + at);
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(gain, t0 + at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t0 + at);
      o.stop(t0 + at + dur + 0.02);
    }
  }
  const beep = () => { tone([[784, 0], [1175, 0.085]], 0.17, 0.16); navigator.vibrate?.(12); };  // your turn
  const gotIt = () => tone([[880, 0], [660, 0.07]], 0.12, 0.07);                              // heard you

  /* "One moment…" only if the wait is real: audio already fetched plays with
     no flash of "thinking". Returns the cancel. */
  function thinkSoon(t) {
    const id = setTimeout(() => { if (t === run && ui && !current) setState("thinking"); }, THINK_MS);
    return () => clearTimeout(id);
  }

  /* Del says the audio at `path`. `answer`: cutting in on this is the start of
     your answer (a question). */
  async function say(path, t, answer = false) {
    const calm = thinkSoon(t);
    skip = false;
    cutStart(answer);
    let buf;
    try { buf = await sound(path); } finally { calm(); }
    alive(t);
    if (skip) return;
    setState("speaking");
    await play(buf);
    alive(t);
  }
  const line = (k, t, answer = false) => say(`/line?k=${enc(k)}`, t, answer);

  // --- the microphone --------------------------------------------------------------
  /* 🔴 On a phone an open microphone puts the page on the call-audio route, so
     Del may play a little quieter: one more reason it is closed while Del talks,
     unless the sitting is live. */
  async function micOn(t) {
    if (mic) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (t !== run || mic || !ctx) {   // paused or opened by another run meanwhile
      stream.getTracks().forEach((x) => x.stop());
      throw new Stop();
    }
    let src = null;
    try {   // a setup failure must not leave the microphone on, untracked
      src = ctx.createMediaStreamSource(stream);
      src.connect(micAn);
    } catch (e) {
      stream.getTracks().forEach((x) => x.stop());
      src?.disconnect();
      throw e;
    }
    mic = { stream, src };
  }
  function micOff() {
    cutDrop();
    cut = null;
    if (barged) { dropRec(barged); barged = null; }
    if (!mic) return;
    mic.stream.getTracks().forEach((x) => x.stop());
    mic.src.disconnect();
    mic = null;
  }

  const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  const extOf = (type) => (/mp4/.test(type) ? "mp4" : /ogg/.test(type) ? "ogg" : "webm");
  function startRec() {
    const type = TYPES.find((x) => window.MediaRecorder?.isTypeSupported?.(x)) || "";
    const rec = new MediaRecorder(mic.stream, type ? { mimeType: type } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.start(250);
    return { rec, chunks, type };
  }
  function dropRec(r) {
    r.rec.ondataavailable = r.rec.onstop = r.rec.onerror = null;
    try { if (r.rec.state !== "inactive") r.rec.stop(); } catch (_) { /* already stopped */ }
  }

  const lvl = new Float32Array(1024);   // both analysers have fftSize 1024
  function rms(an) {
    an.getFloatTimeDomainData(lvl);
    let sum = 0;
    for (const v of lvl) sum += v * v;
    return Math.sqrt(sum / lvl.length);
  }

  // --- cutting in (live only: otherwise the microphone is closed while Del talks) ----
  /* Every TICK_MS while Del's voice is playing: is the applicant talking over
     it? "Loud" = well above the room and above Del's own voice as it comes
     back through the microphone (`echo` × how loud Del is now, held a little
     to cover the echo's delay). `echo` is learned only on quiet ticks, rising
     faster than it falls, so it follows the echo's peaks and the applicant's
     voice never teaches it. Kept for the whole page: the first message
     calibrates it for this device. Tuned in Delta Drills, 2026-10-07, in
     headless Chrome on recorded speech: a voice cuts in through echo at 0.3×
     Del; 0.1× echo, gain-lifted, does not. Right after a cut-in by voice, not
     armed until ARM_MS of quiet: someone still finishing that sentence must
     not cut in on the next message too. */
  function cutStart(answer) {
    cutDrop();
    cut = { answer, armed: !carry, quiet: 0, voiced: 0, gap: 0, hold: 0, pre: null };
    carry = false;
  }
  function cutDrop() {
    if (cut?.pre) { dropRec(cut.pre); cut.pre = null; }
    if (cut) cut.voiced = cut.gap = 0;
  }
  function cutTick() {
    if (!cut || !mic || !ctx) return;
    if (ui?.dataset.state !== "speaking" || !current?.src) { cutDrop(); return; }   // nothing playing: not now
    const m = rms(micAn), o = rms(outAn);
    cut.hold = Math.max(o, cut.hold * 0.95);
    const loud = m > Math.max(0.03, roomFloor * 4, echo * cut.hold * 2);
    if (!loud && cut.hold > 0.02) {
      const r = Math.min(1.5, m / cut.hold);
      echo += (r - echo) * (r > echo ? 0.2 : 0.05);
    }
    if (!cut.armed) {
      cut.quiet = loud ? 0 : cut.quiet + TICK_MS;
      cut.armed = cut.quiet >= ARM_MS;
      return;
    }
    if (loud) {
      cut.voiced += TICK_MS;
      cut.gap = 0;
      // A question: record from the first loud tick, so the words you cut in with are kept.
      if (cut.answer && !cut.pre) { try { cut.pre = startRec(); } catch (_) { cut.pre = null; } }
    } else if (cut.voiced && (cut.gap += TICK_MS) > CUT_GAP_MS) {
      cutDrop();   // a cough, a word of the echo: not a turn
    }
    if (cut.voiced < CUT_MS) return;
    barged = cut.pre;
    cut.pre = null;
    cut = null;
    carry = !barged;   // a skip: you may still be talking. An answer goes on into record() instead
    skip = true;
    current?.stop();
  }

  // --- listening -----------------------------------------------------------------
  /* One spoken answer: a Blob, or null when nothing was said for WAIT_SPEECH_MS.
     `taken`: a recording already running because the applicant cut in, voice heard. */
  async function record(t, taken = null) {
    if (t !== run || !mic) { if (taken) dropRec(taken); throw new Stop(); }
    const r = taken || startRec();
    const { rec } = r;
    setState("listening");
    return new Promise((resolve) => {
      const start = performance.now(), quiet = [];
      let floor = taken ? roomFloor : null, voiced = taken ? CUT_MS : 0, heard = !!taken, since = null, ended = false;
      const finish = (keep) => {
        if (ended) return;
        ended = true;
        clearInterval(tick);
        current = null;
        rec.onstop = () => resolve(keep ? new Blob(r.chunks, { type: rec.mimeType || r.type || "audio/webm" }) : null);
        if (rec.state !== "inactive") rec.stop(); else rec.onstop();
      };
      rec.onerror = () => finish(false);
      const tick = setInterval(() => {
        if (t !== run) return finish(false);
        const v = rms(micAn), now = performance.now(), el = now - start;
        if (floor === null && el < 300) {   // the room's own noise, before you speak; a clear voice already counts
          quiet.push(v);
          if (v > LOUD) voiced += TICK_MS;
          return;
        }
        // Capped: someone who starts talking the moment the mic opens must not
        // become their own "room noise".
        if (floor === null) roomFloor = floor = Math.min(0.015, quiet.sort((a, b) => a - b)[quiet.length >> 1] || 0);
        const loud = v > Math.max(0.012, floor * 3);
        if (loud) { voiced += TICK_MS; since = null; }
        if (voiced >= 200) heard = true;
        if (heard && !loud && since === null) since = now;
        if (heard && since !== null && now - since >= SILENCE_MS) finish(true);
        else if (!heard && el >= WAIT_SPEECH_MS) finish(false);
        else if (el >= MAX_ANSWER_MS) finish(true);
      }, TICK_MS);
      current = { stop: () => finish(true) };   // a tap: "I'm done"
    });
  }

  /* The recorded answer to question `q`, to the server: its reply
     {heard, ack, ...snapshot}. Held until the server has it, so a network
     failure costs a tap, not the answer. */
  async function send(q, blob, t) {
    held = { q, blob };
    setState("thinking");
    const fd = new FormData();
    fd.append("audio", blob, `answer.${extOf(blob.type)}`);
    const r = await api(`/answer?sid=${enc(sid)}&q=${enc(q)}`, { method: "POST", body: fd });
    if (r.status === 409) {   // already answered (an earlier send got through): go on from where it is
      held = null;
      const s = await sitting();
      alive(t);
      return { heard: true, ack: null, ...s };
    }
    if (!r.ok) {
      if (r.status < 500 && r.status !== 429) held = null;   // the server will never take this one
      throw fail(r);
    }
    held = null;
    const s = await r.json();
    alive(t);
    return s;
  }

  // --- the loop ------------------------------------------------------------------
  async function loop(t) {
    const calm = thinkSoon(t);
    let snap;
    try { snap = await sitting(); } finally { calm(); }
    alive(t);
    if (!greeted && snap.phase === "question" && !(held && held.q === snap.q)) {
      step = "intro";
      sound(sayPath(snap.q)).catch(() => {});   // the first question, fetched while the intro is said
      await say(sayPath("intro"), t);
      greeted = true;
    }
    for (;;) {
      alive(t);
      if (snap.phase === "done") {
        step = "outro";
        await say(sayPath("outro"), t);
        live = false;
        micOff();
        setState("done");
        return;
      }
      const q = snap.q;
      step = "question";
      let s = null;
      if (held && held.q === q) s = await send(q, held.blob, t);   // recorded before a failure: not asked again
      else held = null;
      while (!s || !s.heard) {
        if (live) await micOn(t);   // live: talking over Del starts the answer
        if (s && s.again) {          // asked to hear it again: say it again, nothing was recorded
          await line("repeat", t, true);
          await say(sayPath(q), t, true);
        } else if (s) await line("again", t, true);
        else await say(sayPath(q), t, true);
        await micOn(t);             // the answer turn: the mic opens now, not before
        const taken = barged;       // you cut in: already talking, no beep
        barged = null;
        if (!taken) {
          beep();
          await sleep(220);
          alive(t);
        }
        const blob = await record(t, taken);
        alive(t);
        if (!live) micOff();        // not live: closed again until the next turn
        if (!blob) { pause(); throw new Stop(); }
        gotIt();
        s = await send(q, blob, t);
      }
      snap = s;
      if (s.ack) {
        step = "ack";
        if (snap.phase === "question") sound(sayPath(snap.q)).catch(() => {});   // the next question, fetched meanwhile
        await line(s.ack, t);
      }
    }
  }

  async function go() {
    const t = ++run;
    try {
      await loop(t);
    } catch (e) {
      if (e instanceof Stop || t !== run) return;
      console.warn("[voice]", e);
      live = false;
      micOff();
      if (e.name === "NotAllowedError" || e.name === "NotFoundError") { setState("nomic"); return; }
      setState("error");
      try { await line(e.status === 429 ? "busy" : "trouble", t); } catch (_) { /* voice is down too */ }
      if (t === run) setState("error");
    }
  }

  function pause() {
    live = false;   // ‖ ends the conversation: the orb is pressed again to talk over Del
    run += 1;
    skip = true;
    current?.stop();
    micOff();
    setState("paused");
  }

  /* From a tap, always: the AudioContext must start inside the gesture (iOS). */
  function start() {
    if (!supported()) { setState("nosupport"); return; }
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      outAn = ctx.createAnalyser();
      outAn.fftSize = 1024;
      outAn.connect(ctx.destination);
      micAn = ctx.createAnalyser();
      micAn.fftSize = 1024;
      setInterval(cutTick, TICK_MS);
    }
    ctx.resume?.();
    lock();
    setState("starting");
    go();
  }

  // --- screen --------------------------------------------------------------------
  const LABEL = { ready: "Start the interview.", starting: "Starting.",
                  speaking: "Del is speaking. Tap to answer now.", listening: "Listening. Tap when you're done.",
                  thinking: "One moment.", paused: "Paused. Tap to go on.",
                  error: "Something went wrong. Tap to try again.", done: "The interview is complete. Thank you.",
                  nomic: "Microphone blocked. Allow it, then tap.",
                  nosupport: "This browser can't record audio. Try a current Chrome, Edge, Firefox or Safari." };
  // The one line under the orb: the state in words, never the question or the answer.
  const SAY = { ready: "Tap to start", starting: "", speaking: "", listening: "Listening…", thinking: "One moment…",
                paused: "Paused", error: "Something went wrong. Tap to try again.", done: "All done. Thank you.",
                nomic: "Microphone blocked. Allow it, then tap.", nosupport: LABEL.nosupport };
  function setState(s) {
    if (!ui) return;
    const was = ui.dataset.state;
    ui.dataset.live = live ? "1" : "0";
    if (was === s) return;   // the same state again: nothing to redraw (no blink)
    ui.dataset.state = s;
    ui.querySelector(".vm-orb").setAttribute("aria-label", LABEL[s] || s);
    ui.querySelector(".vm-sr").textContent = LABEL[s] || "";
    ui.querySelector(".vm-say").textContent = SAY[s] || "";
    const idle = IDLE.includes(s);
    const pb = ui.querySelector(".vm-pause");
    pb.hidden = ["ready", "done", "nosupport"].includes(s);
    ui.querySelector(".vm-type").hidden = s === "done";
    pb.setAttribute("aria-label", idle ? "Go on" : "Pause");
    if (!pb.firstChild || IDLE.includes(was) !== idle) pb.replaceChildren(icon(idle ? "play" : "pause"));
  }

  // Icons are built as DOM, never parsed from markup strings.
  const ICON = {
    pause: [["rect", { x: 6, y: 5, width: 4, height: 14, rx: 1.5 }], ["rect", { x: 14, y: 5, width: 4, height: 14, rx: 1.5 }]],
    play: [["path", { d: "M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" }]],
    micOff: [["path", { d: "M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16",
                        "stroke-width": 2, "stroke-linecap": "round", fill: "none" }]],
  };
  function icon(name) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const [tag, attrs] of ICON[name]) {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
      svg.append(e);
    }
    return svg;
  }
  const el = (tag, cls, ...kids) => {
    const e = document.createElement(tag);
    e.className = cls;
    e.append(...kids);
    return e;
  };

  function onOrb() {
    const s = ui.dataset.state;
    if (IDLE.includes(s)) start();
    else if (s === "speaking") {
      // Pressed while Del asks: your turn now, and from now on the mic stays open.
      if (step === "question" && !live) { live = true; ui.dataset.live = "1"; }
      skip = true;
      current?.stop();
    } else if (s === "listening") current?.stop();
  }

  function animate() {
    requestAnimationFrame(animate);
    const s = ui.dataset.state;
    const an = s === "speaking" ? outAn : s === "listening" ? micAn : null;
    const target = an ? Math.min(1, rms(an) * 5) : 0;
    level += (target - level) * (target > level ? 0.35 : 0.12);
    ui.style.setProperty("--lvl", level.toFixed(3));
  }

  async function lock() {
    try { wake = await navigator.wakeLock?.request("screen"); } catch (_) { wake = null; }
  }
  function onVisible() {
    const s = ui.dataset.state;
    const running = !IDLE.includes(s) && s !== "done" && s !== "nosupport";
    if (document.hidden) {
      if (running) pause();
      wake?.release?.().catch(() => {});
      wake = null;
    } else if (running) lock();
  }

  function supported() {
    return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder
              && (window.AudioContext || window.webkitAudioContext));
  }

  /* The typed interview: the same sitting, one question at a time as text, for anyone who
     cannot or would rather not speak (or whose browser cannot record). "Back to speaking"
     returns to the orb; either way the next open question is the one asked. */
  function typeMode(root) {
    if (!IDLE.includes(ui.dataset.state) && ui.dataset.state !== "nosupport") pause();
    const n = el("p", "vt-n");
    const q = el("h1", "vt-q");
    const box = el("textarea", "vt-box");
    box.rows = 7;
    box.maxLength = 4000;
    box.setAttribute("aria-label", "Your answer");
    box.placeholder = "Type your answer here.";
    const send = el("button", "vt-send", "Send answer");
    const err = el("p", "vt-err");
    err.setAttribute("role", "alert");
    const back = el("button", "vt-back", "Back to speaking");
    const panel = el("main", "vt", n, q, box, send, err, back);
    for (const b of panel.querySelectorAll("button")) b.type = "button";
    let open = null;
    const busy = (on, label) => { send.disabled = box.readOnly = on; send.textContent = on ? label : "Send answer"; };
    async function show(snap) {
      err.textContent = "";
      if (snap.phase === "done") {
        open = null;
        n.textContent = `${snap.total} of ${snap.total} answered`;
        q.textContent = "That was the last question. Thank you!";
        box.hidden = send.hidden = back.hidden = true;
        return;
      }
      const r = await api(`/text?sid=${enc(sid)}&m=${enc(snap.q)}`);
      if (!r.ok) throw fail(r);
      open = snap.q;
      n.textContent = `Question ${snap.n + 1} of ${snap.total}`;
      q.textContent = (await r.json()).text;
      box.value = "";
      box.focus();
    }
    async function first() {
      busy(true, "Loading…");
      try { await show(await sitting()); } catch (_) { err.textContent = "Can't reach the server. Try again."; }
      busy(false);
    }
    send.addEventListener("click", async () => {
      const text = box.value.trim();
      if (!open) return;
      if (text.length < 2) { err.textContent = "Type your answer first."; box.focus(); return; }
      busy(true, "Sending…");
      try {
        const r = await api(`/typed?sid=${enc(sid)}&q=${enc(open)}`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
        if (r.status === 409) await show(await sitting());   // already answered elsewhere: go on from where it is
        else if (!r.ok) err.textContent = r.status === 429 ? "Too many answers this hour. Try again later." : "That didn't go through. Try again.";
        else {
          const s = await r.json();
          if (s.again) err.textContent = "The question is above. Take your time, then type your answer.";
          else if (!s.heard) err.textContent = "Add a little more to your answer.";
          else await show(s);
        }
      } catch (_) {
        err.textContent = "Can't reach the server. Your answer is still here: try again.";
      }
      busy(false);
    });
    back.addEventListener("click", () => {
      panel.remove();
      ui.hidden = false;
      greeted = true;   // back to the orb mid-interview: straight to the open question, no welcome again
      if (ui.dataset.state !== "nosupport") setState(supported() ? "paused" : "nosupport");
    });
    ui.hidden = true;
    root.append(panel);
    first();
  }

  /* Draw the screen into `root`. `?new=1` forgets the sitting kept in this browser.
     `mine`: a sitting just made for this page (its questions were prepared): go on from it. */
  function mount(root, mine = null) {
    if (ui) return;
    const url = new URL(location.href);
    if (url.searchParams.has("new")) {
      fresh = true;
      store(null);
      url.searchParams.delete("new");
      history.replaceState(null, "", url);
    }
    try { sid = localStorage.getItem(SID_KEY) || null; } catch (_) { sid = null; }
    if (mine) { sid = mine; store(mine); }   // also where the browser keeps nothing (a private window)
    // Del's glass orb (orb.css): rings of light orbiting inside, then the rim, then the icons.
    const orb = el("button", "vm-orb",
                   el("span", "ribs", el("i", "rib"), el("i", "rib"), el("i", "rib"), el("i", "rib")),
                   el("span", "orb3-rim"),
                   el("span", "vm-icon vm-icon-play", icon("play")),
                   el("span", "vm-icon vm-icon-mic", icon("micOff")));
    const say = el("p", "vm-say");
    say.setAttribute("aria-hidden", "true");
    const sr = el("p", "vm-sr");
    sr.setAttribute("aria-live", "polite");
    const pb = el("button", "vm-btn vm-pause");
    const type = el("button", "vm-type", "Type my answers instead");
    ui = el("main", "vm", orb, say, type, el("div", "vm-bar", pb), sr);
    for (const b of ui.querySelectorAll("button")) b.type = "button";
    ui.setAttribute("aria-label", "Voice interview");
    orb.addEventListener("click", onOrb);
    type.addEventListener("click", () => typeMode(root));
    pb.addEventListener("click", () => { if (IDLE.includes(ui.dataset.state)) start(); else pause(); });
    root.append(ui);
    document.addEventListener("visibilitychange", onVisible);
    setState(supported() ? "ready" : "nosupport");
    animate();
  }

  window.DelVoice = { mount, pause, supported, state: () => ui?.dataset.state || null, live: () => live };
})();
