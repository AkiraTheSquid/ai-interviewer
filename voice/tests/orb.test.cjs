/* The orb page in headless Chrome with a fake microphone, against server.py in
   VOICE_FAKE mode (no OpenAI). Needs playwright-core and Google Chrome.

       node voice/tests/orb.test.cjs

   Run A (a voice for 1.2 s, then quiet): start, mic closed while Del talks, a
   turn ended by silence, a turn ended by a tap, pause / go on, an upload that
   fails is held and sent again, reload and resume, through to the end, layout.
   Run B (a voice that keeps coming back): tap over Del = live, mic stays open,
   talking over Del cuts in.
   Run C (sign-in on, this test playing Google): the sign-in screen, a refused
   credential, signing in, an answer, another person cannot reach the sitting,
   signing out, and the same sitting again after signing back in.
   Run D (sign-in on, and a funder: VOICE_EVALUATOR=ltff): "Your project" before
   the orb, a description that is too short, one the server cannot prepare, one
   it can (the orb then opens on that sitting and asks its first question), no
   project asked for on coming back, and "New interview" → skip → the general
   questions in a sitting of their own.
   Run E (the first thing said is "What was the question?"): Del says the
   question again, nothing is recorded, and the next answer counts. */
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const { chromium } = require("playwright-core");

const VOICE = path.resolve(__dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "voice-orb-"));
const SHOTS = process.env.SHOTS || "";
let checks = 0;
const ok = (cond, what) => { checks++; if (!cond) throw new Error("FAILED: " + what); console.log("ok   " + what); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 16 kHz mono WAV: `on` s of a 300 Hz tone, then `off` s of silence. */
function wav(file, on, off) {
  const rate = 16000, n = Math.round(rate * (on + off)), data = Buffer.alloc(n * 2);
  for (let i = 0; i < Math.round(rate * on); i++) data.writeInt16LE(Math.round(13000 * Math.sin(2 * Math.PI * 300 * i / rate)), i * 2);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
  return file;
}
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

async function server(env) {
  const port = await freePort();
  const data = fs.mkdtempSync(path.join(TMP, "data-"));
  const proc = spawn(path.join(VOICE, ".venv/bin/python"), [path.join(VOICE, "server.py")],
    { env: { ...process.env, GOOGLE_CLIENT_ID: "", GOOGLE_CERTS_URL: "", VOICE_EVALUATOR: "", VOICE_FAKE: "1", VOICE_DATA: data, VOICE_PORT: String(port), ...env }, stdio: ["ignore", "ignore", "pipe"] });
  let err = "";
  proc.stderr.on("data", (d) => { err += d; });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; ; i++) {
    try { if ((await fetch(base + "/api/health")).ok) break; } catch (_) { /* not up yet */ }
    if (i > 100) throw new Error("server did not start:\n" + err);
    await sleep(100);
  }
  return { base, data, stop: () => proc.kill() };
}

/* Runs in the page before its scripts: counts microphone opens and logs every state. */
function probe() {
  const T = (window.__t = { gum: 0, streams: [], states: [] });
  T.active = () => T.streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === "live").length;
  const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { T.gum++; const s = await orig(c); T.streams.push(s); return s; };
  new MutationObserver((ms) => {
    for (const m of ms) if (m.target.classList?.contains("vm")) T.states.push({ s: m.target.dataset.state, gum: T.gum, active: T.active(), at: performance.now() });
  }).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-state"] });
}

async function browser(micFile) {
  const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: true,
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${micFile}`] });
  const page = await b.newPage({ viewport: { width: 390, height: 700 } });
  const errors = [], says = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // Something the page's own content rules refused (a script, a style, a sound) counts as an error.
  page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/i.test(m.text())) errors.push(m.text()); });
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.endsWith("/say")) says.push(u.searchParams.get("m")); });
  await page.addInitScript(probe);
  return { b, page, errors, says };
}
const state = (page) => page.evaluate(() => DelVoice.state());
const until = (page, s, ms = 15000) => page.waitForFunction((x) => DelVoice.state() === x, s, { timeout: ms });
const n = async (srv, page) => (await (await fetch(`${srv.base}/api/voice/session?sid=${await page.evaluate(() => localStorage.getItem("del_voice_sid"))}`)).json());
const orb = (page) => page.click(".vm-orb");

async function runA() {
  const srv = await server({});
  const { b, page, errors, says } = await browser(wav(path.join(TMP, "once.wav"), 1.2, 0.3) + "%noloop");
  try {
    await page.goto(srv.base + "/");
    ok(await state(page) === "ready", "A: opens ready, nothing started");
    ok(await page.textContent(".vm-say") === "Tap to start", "A: says Tap to start");
    ok(await page.isHidden(".vm-pause"), "A: no pause button before the start");
    ok(await page.evaluate(() => __t.gum) === 0, "A: no microphone asked for on load");
    ok(!(await page.evaluate(() => localStorage.getItem("del_voice_sid"))), "A: no sitting made on load");

    await orb(page);
    await until(page, "listening");
    const st = await page.evaluate(() => __t.states);
    const spoke = st.filter((x) => x.s === "speaking");
    ok(spoke.length >= 1 && spoke.every((x) => x.gum === 0 && x.active === 0), "A: mic closed while Del gives the intro and the first question");
    ok(await page.evaluate(() => __t.gum) === 1, "A: mic opened once, for the answer");
    ok(says.length === 2 && says.includes("intro") && says.includes("warmup"), "A: asked for the intro and the first question, nothing else");
    ok(!st.some((x) => x.s === "thinking"), "A: no flash of One moment… on a fast start");
    ok(await page.textContent(".vm-say") === "Listening…", "A: says Listening…");
    ok(!(await page.evaluate(() => document.body.innerText)).includes("pulled you toward"), "A: the question's text is not on the page");

    const t0 = Date.now();
    await page.waitForFunction(() => DelVoice.state() !== "listening", null, { timeout: 15000 });
    const took = Date.now() - t0;
    ok(took > 3500 && took < 9000, `A: silence ended the turn (${took} ms)`);
    await until(page, "listening");
    ok((await n(srv, page)).n === 1, "A: first answer taken by the server");
    ok(await page.evaluate(() => __t.states.filter((x) => x.s === "speaking").slice(-1)[0].active) === 0, "A: mic closed again while Del asks the next one");
    ok(await page.evaluate(() => __t.gum) === 2, "A: mic opened again for the second answer");

    await sleep(500);
    await orb(page);   // a tap: I'm done
    await page.waitForFunction(() => DelVoice.state() !== "listening", null, { timeout: 8000 });
    await until(page, "listening");
    ok((await n(srv, page)).n === 2, "A: a tap ended the second turn");
    ok(await page.evaluate(() => DelVoice.live()) === false, "A: a tap while listening does not make it live");

    // pause while Del is asking, then go on
    await sleep(300);
    await orb(page);
    await until(page, "speaking");
    await page.click(".vm-pause");
    ok(await state(page) === "paused", "A: pause while Del talks");
    ok(await page.evaluate(() => __t.active()) === 0, "A: paused = microphone closed");
    ok(await page.getAttribute(".vm-pause", "aria-label") === "Go on", "A: pause button became Go on");
    for (const [w, h] of [[320, 640], [390, 700], [700, 340], [1280, 800]]) {
      await page.setViewportSize({ width: w, height: h });
      const box = await page.evaluate(() => [".vm-orb", ".vm-say", ".vm-pause"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
      const inside = box.every(([l, t, r, bt]) => l >= 0 && t >= 0 && r <= w && bt <= h);
      const apart = box[0][3] <= box[1][1] + 1 && box[1][3] <= box[2][1] + 1;
      ok(inside && apart, `A: orb, line and button fit ${w}×${h} without overlap`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `paused-${w}x${h}.png`) });
    }
    await page.setViewportSize({ width: 390, height: 700 });
    const before = says.length;
    await orb(page);
    await until(page, "listening");
    ok(says.slice(before).every((m) => m !== "intro"), "A: going on does not say the intro again");
    ok((await n(srv, page)).n === 3, "A: third question still open after the pause");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "listening-390x700.png") });

    // the upload fails once: the answer is held and sent again, not asked again
    let failed = 0;
    await page.route("**/api/voice/answer*", (route) => (failed++ ? route.continue() : route.abort()));
    await sleep(400);
    await orb(page);
    await until(page, "error");
    ok((await n(srv, page)).n === 3, "A: failed upload, nothing taken");
    ok(await page.evaluate(() => __t.active()) === 0, "A: error = microphone closed");
    await page.waitForFunction(() => __t.states.slice(-1)[0].s === "error" && __t.states.slice(-2)[0].s === "speaking", null, { timeout: 8000 });   // "trouble" was said
    const mark = await page.evaluate(() => __t.states.length);
    await orb(page);
    await until(page, "listening");
    ok((await n(srv, page)).n === 4, "A: the held answer was sent again");
    const after = await page.evaluate((m) => __t.states.slice(m).map((x) => x.s), mark);
    ok(after.filter((s) => s === "listening").length === 1, "A: it was not recorded twice (" + after.join(" → ") + ")");
    await page.unroute("**/api/voice/answer*");

    // reload: the sitting is kept, a short welcome back, then the open question
    await page.reload();
    ok(await state(page) === "ready", "A: reload opens ready");
    says.length = 0;
    await orb(page);
    await until(page, "listening");
    ok(says.length === 2 && says.includes("intro") && says.includes("wrong") && (await n(srv, page)).n === 4, "A: reload resumes at the fifth question");

    // through to the end
    for (let i = 4; i < 9; i++) {
      await until(page, "listening");
      await sleep(250);
      await orb(page);
      await page.waitForFunction(() => DelVoice.state() !== "listening", null, { timeout: 8000 });
    }
    await until(page, "done");
    const fin = await n(srv, page);
    ok(fin.phase === "done" && fin.n === 9, "A: all nine answered");
    ok(says.slice(-1)[0] === "outro", "A: the outro was said");
    ok(await page.textContent(".vm-say") === "All done. Thank you." && await page.isHidden(".vm-pause"), "A: done screen");
    ok(await page.evaluate(() => __t.active()) === 0, "A: done = microphone closed");
    await orb(page);
    await sleep(400);
    ok(await state(page) === "done", "A: the orb does nothing once done");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "done-390x700.png") });
    const log = fs.readdirSync(path.join(srv.data, "sessions")).filter((f) => f.endsWith(".jsonl"));
    const recs = fs.readFileSync(path.join(srv.data, "sessions", log[0]), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    ok(log.length === 1 && recs.filter((r) => r.k === "answer").length === 9, "A: one sitting on disk with nine answers");
    ok(errors.length === 0, "A: no page errors " + errors.join(" | "));
  } finally { await b.close(); srv.stop(); }
}

async function runB() {
  const srv = await server({ VOICE_FAKE_SECONDS: "5" });
  const { b, page, errors } = await browser(wav(path.join(TMP, "loop.wav"), 1.0, 1.0));
  try {
    await page.goto(srv.base + "/?new=1");
    await page.waitForSelector(".vm");                   // the orb is put up once the page knows whether sign-in is on
    ok(!page.url().includes("new="), "B: ?new=1 is taken off the address");
    await orb(page);
    await until(page, "speaking");                       // the intro (5 s)
    await sleep(1500);
    ok(await state(page) === "speaking" && await page.evaluate(() => __t.gum) === 0, "B: not live: talking over Del does nothing, mic closed");
    await orb(page);                                     // skip the intro
    await sleep(800);                                    // the question is being said now (same state: no redraw)
    ok(await state(page) === "speaking" && await page.evaluate(() => DelVoice.live()) === false, "B: skipping the intro goes to the question and does not make it live");
    await orb(page);                                     // pressed over the question: answer now, live from here
    await until(page, "listening");
    ok(await page.evaluate(() => DelVoice.live()) && await page.getAttribute(".vm", "data-live") === "1", "B: pressing the orb over the question = live, ring on");
    await sleep(1300);
    await orb(page);                                     // done
    await page.waitForFunction(() => DelVoice.state() !== "listening", null, { timeout: 8000 });
    ok((await n(srv, page)).n === 1, "B: answer taken");
    // Live: the mic stays open, and the looping voice cuts in on the next question.
    const mark = await page.evaluate(() => __t.states.length);
    await until(page, "listening", 20000);
    const seq = await page.evaluate((m) => __t.states.slice(m), mark);
    ok(seq.filter((x) => x.s === "speaking").every((x) => x.active === 1), "B: live keeps the microphone open while Del talks");
    ok(await page.evaluate(() => __t.gum) === 1, "B: one microphone for the whole live sitting");
    const asked = seq.filter((x) => x.s === "speaking").slice(-1)[0], heard = seq.filter((x) => x.s === "listening").slice(-1)[0];
    ok(heard.at - asked.at < 4500, `B: the voice cut in on a 5 s question after ${Math.round(heard.at - asked.at)} ms`);
    await page.click(".vm-pause");
    ok(await page.evaluate(() => DelVoice.live()) === false && await page.getAttribute(".vm", "data-live") === "0"
       && await page.evaluate(() => __t.active()) === 0, "B: pause ends live and closes the microphone");
    ok(errors.length === 0, "B: no page errors " + errors.join(" | "));
  } finally { await b.close(); srv.stop(); }
}

/* Plays Google (as AIS-Match's tests/stand_in_google.cjs does): a signing key
   of its own, whose public half the server is started trusting, and a stand-in
   for Google's button script that hands the page whatever credential a test set. */
function google() {
  const key = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  const jwk = crypto.createPublicKey(key).export({ format: "jwk" });
  const file = path.join(TMP, "jwks.json");
  fs.writeFileSync(file, JSON.stringify({ keys: [{ ...jwk, kid: "test-1", alg: "RS256", use: "sig" }] }));
  const b64 = (v) => Buffer.from(v).toString("base64url");
  const credential = (claims, signWith = key) => {
    const t = Math.floor(Date.now() / 1000);
    const data = b64(JSON.stringify({ alg: "RS256", kid: "test-1", typ: "JWT" })) + "." +
      b64(JSON.stringify({ iss: "https://accounts.google.com", aud: "test-client", iat: t, exp: t + 3600, email_verified: true, ...claims }));
    return data + "." + crypto.createSign("RSA-SHA256").update(data).sign(signWith).toString("base64url");
  };
  const SCRIPT = `window.google = { accounts: { id: {
    initialize(o) { window.__gis = o; },
    renderButton(el) { el.innerHTML = '<button type="button" id="g-fake">Continue with Google</button>'; el.firstChild.onclick = () => window.__gis.callback({ credential: window.__cred }); },
    prompt() {}, cancel() {}, disableAutoSelect() {} } } };`;
  const install = (page) => page.route("https://accounts.google.com/gsi/client", (r) => r.fulfill({ contentType: "text/javascript", body: SCRIPT }));
  const press = async (page, cred) => {
    await page.waitForSelector("#g-fake");
    await page.evaluate((c) => { window.__cred = c; }, cred);
    await page.click("#g-fake");
  };
  const env = { GOOGLE_CLIENT_ID: "test-client", GOOGLE_CERTS_URL: "file://" + file, VOICE_COOKIE_SECURE: "0" };
  return { credential, install, press, env, other: crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey };
}

async function runC() {
  const g = google();
  const srv = await server(g.env);
  const { b, page, errors } = await browser(wav(path.join(TMP, "once-c.wav"), 1.2, 30) + "%noloop");
  const voiceCalls = [];
  page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/voice/")) voiceCalls.push(r.url()); });
  const mine = (p) => p.evaluate(async () => {
    const r = await fetch("/api/voice/session", { method: "POST", headers: { "X-Requested-With": "del-voice" } });
    return r.ok ? r.json() : { status: r.status };
  });
  try {
    await g.install(page);
    await page.goto(srv.base + "/");
    await page.waitForSelector("#g-fake");
    ok(await page.locator(".si").count() === 1 && await page.locator(".vm").count() === 0, "C: signed out = the sign-in screen, no orb");
    ok(voiceCalls.length === 0 && await page.evaluate(() => __t.gum) === 0, "C: nothing of the interview is asked for before sign-in");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "signin-390x700.png") });
    await g.press(page, g.credential({ sub: "sub-1", email: "one@example.org", name: "Ada One" }, g.other));
    await page.waitForFunction(() => document.querySelector(".si-err").textContent.length > 0);
    ok((await page.textContent(".si-err")).includes("did not go through") && await page.locator(".vm").count() === 0,
       "C: a credential Google did not sign is refused, and says so");
    await g.press(page, g.credential({ sub: "sub-1", email: "one@example.org", name: "Ada One" }));
    await page.waitForSelector(".vm");
    ok(await page.textContent(".who-name") === "Ada One" && await page.locator(".si").count() === 0, "C: signed in = the orb, with my name");
    ok(await state(page) === "ready" && voiceCalls.length === 0, "C: still nothing asked for until the orb is tapped");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "signedin-390x700.png") });
    await orb(page);
    await until(page, "listening");
    await page.waitForFunction(() => DelVoice.state() !== "listening", null, { timeout: 12000 });
    await until(page, "speaking");
    const sid = await page.evaluate(() => localStorage.getItem("del_voice_sid"));
    const first = await mine(page);
    ok(first.sid === sid && first.n === 1, "C: the answer is taken, in my sitting");
    // Another person, in a browser of their own.
    const ctx2 = await b.newContext();
    const page2 = await ctx2.newPage();
    await g.install(page2);
    await page2.goto(srv.base + "/");
    await g.press(page2, g.credential({ sub: "sub-2", email: "two@example.org", name: "Bo Two" }));
    await page2.waitForSelector(".vm");
    const peek = await page2.evaluate(async (s) => [(await fetch("/api/voice/session?sid=" + s)).status, (await fetch("/api/voice/say?sid=" + s + "&m=intro")).status], sid);
    ok(peek[0] === 404 && peek[1] === 404, "C: for another signed-in person my sitting does not exist");
    ok((await mine(page2)).sid !== sid, "C: they get a sitting of their own");
    await ctx2.close();
    ok((await fetch(srv.base + "/api/voice/session?sid=" + sid)).status === 401, "C: and nobody reaches it without signing in");
    // Sign out: back to the sign-in screen, the session is over, the sitting id is forgotten here.
    await page.click(".who-out");
    await page.waitForSelector("#g-fake");
    ok(await page.evaluate(async () => (await fetch("/api/me")).status) === 401
       && await page.evaluate(() => localStorage.getItem("del_voice_sid")) === null
       && await page.evaluate(() => __t.active()) === 0, "C: sign out ends the session, forgets the sitting id, closes the microphone");
    // Back in: the same interview, where it stood (as on another device).
    await g.press(page, g.credential({ sub: "sub-1", email: "one@example.org", name: "Ada One" }));
    await page.waitForSelector(".vm");
    const back = await mine(page);
    ok(back.sid === sid && back.n === 1, "C: signing back in gives the same sitting, one answer in");
    ok(errors.length === 0, "C: no page errors " + errors.join(" | "));
  } finally { await b.close(); srv.stop(); }
}

async function runD() {
  const g = google();
  const srv = await server({ ...g.env, VOICE_EVALUATOR: "ltff" });
  const { b, page, errors } = await browser(wav(path.join(TMP, "once-d.wav"), 1.2, 30) + "%noloop");
  const posts = [];
  page.on("request", (r) => { if (r.method() === "POST" && new URL(r.url()).pathname.startsWith("/api/voice/")) posts.push(new URL(r.url()).pathname); });
  const start = (sid) => JSON.parse(fs.readFileSync(path.join(srv.data, "sessions", sid + ".jsonl"), "utf8").split("\n")[0]);
  const sidNow = () => page.evaluate(() => localStorage.getItem("del_voice_sid"));
  const PROJECT = "I want to find out whether a model that is deliberately underperforming on an evaluation can be told apart "
    + "from one that is honestly weak, using only its outputs. I will build password-locked models as ground truth. Six months.";
  try {
    await g.install(page);
    await page.goto(srv.base + "/");
    await g.press(page, g.credential({ sub: "sub-d", email: "dee@example.org", name: "Dee Four" }));
    await page.waitForSelector(".pj");
    ok(await page.locator(".vm").count() === 0 && posts.length === 0, "D: signed in with no interview yet = Your project, no orb, nothing started");
    ok(await page.isHidden(".who-new") && await page.locator(".pj-back").count() === 0, "D: nothing to go back to or start over yet");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "project-390x700.png") });

    await page.fill(".pj-text", "A grant for my research.");
    await page.click(".pj-go");
    ok((await page.textContent(".si-err")).includes("a little more") && posts.length === 0, "D: too short says so, and is not sent");

    await page.fill(".pj-text", PROJECT);
    await page.route("**/api/voice/project", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"detail":"x"}' }), { times: 1 });
    await page.click(".pj-go");
    await page.waitForFunction(() => document.querySelector(".si-err").textContent.includes("couldn't prepare"));
    ok(await page.isEnabled(".pj-go") && await page.inputValue(".pj-text") === PROJECT && !(await sidNow()),
       "D: questions that cannot be prepared: said so, the text is kept, nothing started");

    await page.click(".pj-go");
    await page.waitForSelector(".vm");
    const sid = await sidNow();
    const first = start(sid);
    ok(await page.locator(".pj").count() === 0 && await state(page) === "ready", "D: prepared = the orb, ready");
    ok(first.written === "project" && first.questions.length === 10 && first.questions[1] === "q01", "D: the sitting has questions of its own");
    ok(fs.readFileSync(path.join(srv.data, "sessions", sid, "project.txt"), "utf8") === PROJECT, "D: the description is kept with the sitting");
    ok(await page.isVisible(".who-new") && await page.isVisible(".who-out"), "D: New interview is offered beside Sign out, now that there is one");
    await orb(page);
    await until(page, "listening");
    ok(await sidNow() === sid && posts.filter((x) => x === "/api/voice/session").length === 0, "D: the orb did not start another sitting");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "project-orb-390x700.png") });

    await page.reload();
    await page.waitForSelector(".vm");
    ok(await page.locator(".pj").count() === 0 && await sidNow() === sid, "D: coming back = the orb on my interview, no project asked for");
    await page.click(".who-new");
    await page.waitForSelector(".pj");
    ok(new URL(page.url()).searchParams.has("new") && await page.locator(".pj-back").count() === 1 && await sidNow() === sid,
       "D: New interview = Your project again, with a way back, the old sitting untouched");
    ok(await page.isHidden(".who-new"), "D: and no New interview button on Your project itself");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "project-new-390x700.png") });
    await page.click(".pj-skip");
    await page.waitForSelector(".vm");
    await orb(page);
    await until(page, "listening");
    const sid2 = await sidNow();
    ok(sid2 && sid2 !== sid && start(sid2).written === "general" && start(sid2).questions.length === 10,
       "D: skipped = a new sitting on the funder's general questions");
    ok(!new URL(page.url()).searchParams.has("new"), "D: the address no longer asks for a new one");
    ok(errors.length === 0, "D: no page errors " + errors.join(" | "));
  } finally { await b.close(); srv.stop(); }
}

async function runE() {
  const srv = await server({ VOICE_FAKE_TEXT: "What was the question?|This is a test answer." });
  const { b, page, errors } = await browser(wav(path.join(TMP, "once-e.wav"), 1.2, 0.3) + "%noloop");
  const lines = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.endsWith("/line")) lines.push(u.searchParams.get("k")); });
  try {
    await page.goto(srv.base + "/");
    await orb(page);
    await until(page, "listening");
    await page.waitForFunction(() => DelVoice.state() !== "listening", null, { timeout: 15000 });
    await until(page, "listening");
    ok(lines.includes("repeat") && !lines.includes("again"), "E: asked again → Del says it again, not 'didn't catch that'");
    ok(!lines.some((k) => /^ack/.test(k)), "E: no 'thanks' for a request to repeat");
    const s = await n(srv, page);
    ok(s.n === 0 && s.q === "warmup", "E: nothing recorded, the same question still open");
    const spoke = await page.evaluate(() => __t.states.filter((x) => x.s === "speaking").length);
    ok(spoke >= 2, "E: Del spoke again before listening");
    await sleep(500);
    await orb(page);   // a tap: this answer is the real one
    await page.waitForFunction(() => DelVoice.state() !== "listening", null, { timeout: 8000 });
    await until(page, "listening");
    ok((await n(srv, page)).n === 1, "E: the next answer counts");
    ok(errors.length === 0, "E: no page errors " + errors.join(" | "));
  } finally {
    await b.close();
    srv.stop();
  }
}

(async () => {
  try {
    await runA();
    await runB();
    await runC();
    await runD();
    await runE();
    console.log(`${checks} checks passed`);
  } catch (e) {
    console.error(String(e.stack || e));
    process.exitCode = 1;
  } finally {
    fs.rmSync(TMP, { recursive: true, force: true });
  }
})();
