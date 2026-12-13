/* The page around the orb: who is signed in, and the applicant's project.

   Sign-in is with Google only (ported from the AIS-Match app). Google's own
   script draws the button and hands back a signed credential; the server
   checks it and sets a session cookie. When the server has no Google client
   set (local use), there is no sign-in and the orb is simply shown.

   Before a new interview the applicant may describe their project. The
   server then writes the questions about that project (10 to 30 s) and the
   orb opens on them; skipped, the orb opens on the general questions. The
   page never sees the questions either way: only the id of the sitting. */
(function () {
  "use strict";

  const WRITE = { "Content-Type": "application/json", "X-Requested-With": "del-voice" };
  const el = (tag, cls, ...kids) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.append(...kids);
    return n;
  };

  function message(text) {
    document.body.append(el("main", "si", el("h1", "si-title", "Del"), el("p", "si-note", text)));
  }

  function googleScript() {
    return new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = "https://accounts.google.com/gsi/client";
      tag.async = true;
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.append(tag);
    });
  }

  /* The first visit in a tab opens on a dark screen: "Hello", then "I'm Del", then the page
     rises in. Once per tab session; a click or key skips it; none when motion is turned down. */
  function introOnce(home) {
    let seen = true;
    try { seen = sessionStorage.getItem("del-intro") === "1"; sessionStorage.setItem("del-intro", "1"); } catch (_) { seen = true; }
    if (seen || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const intro = el("div", "intro", el("span", "intro-word", "Hello"), el("span", "intro-word", "I\u2019m Del"));
    intro.setAttribute("aria-hidden", "true");
    home.classList.add("has-intro");
    home.append(intro);
    const end = () => {
      intro.remove();
      removeEventListener("keydown", skip);
    };
    const skip = () => { home.classList.remove("has-intro"); end(); };
    intro.addEventListener("click", skip);
    addEventListener("keydown", skip, { once: true });
    intro.addEventListener("animationend", (e) => { if (e.target === intro) end(); });
  }

  async function signInScreen(clientId) {
    const btn = el("div", "si-btn");
    btn.id = "g-btn";
    const err = el("p", "si-err");
    err.setAttribute("role", "alert");
    /* The front page, on one screen: Del's orb, what Del is, a door for each kind of visitor
       (the applicant signs in here; reviewers have their own page and sign-in), and a pill
       that cycles the three findings the reviewer side is built on. */
    const link = (href, text, cls) => { const a = el("a", cls, text); a.href = href; return a; };
    const deco = (node) => { node.setAttribute("aria-hidden", "true"); return node; };
    const FACTS = [
      ["47%", "of reviews moved after seeing others\u2019 scores, so you judge first", "Teplitskiy et al."],
      ["AI second", "seeing the AI after your own call cuts over-reliance", "Bu\u00e7inca et al., 2021"],
      ["No score", "Del finds evidence per criterion; people make the call", "as LTFF reviews"],
    ];
    const factText = el("span", "tick-text");
    const showFact = (k) => {
      const [big, text, source] = FACTS[k];
      factText.replaceChildren(el("b", "", big), " " + text + " ", el("small", "", "\u00b7 " + source));
    };
    showFact(0);
    const tick = el("p", "tick", el("span", "tick-tag", "Research"), factText);
    document.body.append(el("main", "home sky",
      deco(el("div", "fog", el("i", ""), el("i", ""), el("i", ""))),
      deco(el("div", "orb3", el("div", "ribs", el("i", "rib"), el("i", "rib"), el("i", "rib"), el("i", "rib")), el("span", "orb3-rim"))),
      el("p", "home-hello", "Hi, I\u2019m Del"),
      el("h1", "home-title", "Hear every applicant.", el("br"), "Judge before the AI does."),
      el("p", "home-sub", "Reviewers can\u2019t interview hundreds of applicants. Del can, in depth, so your time goes into judging, not reading. The decision stays yours."),
      el("div", "doors",
        el("section", "door", el("h2", "", "Applying for a grant"), btn, err),
        el("section", "door", el("h2", "", "Reviewing for a funder"), link("/review", "Open reviewer page \u2192", "door-go"))),
      deco(tick),
      el("ul", "sr-only", ...FACTS.map(([big, text, source]) => el("li", "", `${big}: ${text} (${source})`)))));
    introOnce(document.querySelector(".home"));
    // Screen readers get the list above; the pill turns over every 5 s, holds while the
    // pointer is on it, and stays on the first finding when motion is turned down.
    let k = 0, held = false;
    tick.addEventListener("mouseenter", () => { held = true; });
    tick.addEventListener("mouseleave", () => { held = false; });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInterval(() => {
        if (held) return;
        factText.classList.add("is-out");
        setTimeout(() => { if (!held) { k = (k + 1) % FACTS.length; showFact(k); } factText.classList.remove("is-out"); }, 350);
      }, 5000);
    }
    let busy = false;
    async function signedIn(answer) {
      if (busy) return;
      busy = true;
      err.textContent = "";
      try {
        const r = await fetch("/api/auth/google", { method: "POST", headers: WRITE, body: JSON.stringify({ credential: answer.credential }) });
        if (r.ok) { location.reload(); return; }
        const d = await r.json().catch(() => ({}));
        err.textContent = typeof d.detail === "string" ? d.detail : "Sign-in did not go through. Try again.";
      } catch (_) {
        err.textContent = "Can't reach the server. Try again.";
      }
      busy = false;
    }
    try {
      await googleScript();
      window.google.accounts.id.initialize({ client_id: clientId, callback: signedIn, auto_select: false });
      window.google.accounts.id.renderButton(btn, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 280 });
    } catch (_) {
      err.textContent = "Google's sign-in button did not load. Check your connection or blocker, then reload.";
    }
  }

  /* "Your project": resolves when the orb may be shown, with the id of the
     sitting prepared for it (null = skipped). `back`: there is an interview
     to go back to (the applicant asked for a new one). */
  function projectScreen(limits, back) {
    return new Promise((resolve) => {
      const box = el("textarea", "pj-text");
      box.maxLength = limits.max;
      box.rows = 9;
      box.placeholder = "What you plan to do, why it matters, what you have done so far, and what the money is for.";
      box.setAttribute("aria-label", "Your project");
      const go = el("button", "pj-go", "Prepare my interview");
      const skip = el("button", "pj-skip", "Skip this: ask me general questions");
      const err = el("p", "si-err");
      err.setAttribute("role", "alert");
      const kids = [el("h1", "si-title", "Your project"),
        el("p", "si-note pj-note", "Paste a short description of your project. Del reads it and asks about it, aloud. "
          + "It is kept with your interview for the reviewer."),
        box, go, skip];
      if (back) {
        const stay = el("a", "pj-back", "Back to the interview I started");
        stay.href = "/";
        kids.push(stay);
      }
      const screen = el("main", "si pj", ...kids, err);
      for (const b of [go, skip]) b.type = "button";
      const done = (sid) => { screen.remove(); resolve(sid || null); };
      const busy = (on) => {
        go.disabled = skip.disabled = box.readOnly = on;
        go.textContent = on ? "Del is reading your project…" : "Prepare my interview";
        screen.dataset.busy = on ? "1" : "0";
      };
      skip.addEventListener("click", () => done());
      go.addEventListener("click", async () => {
        const text = box.value.trim();
        err.textContent = "";
        if (text.length < limits.min) {
          err.textContent = `Add a little more: a few sentences, at least ${limits.min} characters.`;
          box.focus();
          return;
        }
        busy(true);
        try {
          const r = await fetch("/api/voice/project", { method: "POST", headers: WRITE, body: JSON.stringify({ text }) });
          if (r.ok) {
            const s = await r.json();
            // The orb goes on from this sitting; "?new=1" would make it start another.
            const url = new URL(location.href);
            url.searchParams.delete("new");
            history.replaceState(null, "", url);
            done(s.sid);
            return;
          }
          if (r.status === 401) { location.reload(); return; }
          err.textContent = r.status === 429
            ? "Too many interviews were prepared this hour. Try later, or take the general questions."
            : "Del couldn't prepare questions about your project just now. Try again, or take the general questions.";
        } catch (_) {
          err.textContent = "Can't reach the server. Try again.";
        }
        busy(false);
      });
      document.body.append(screen);
      box.focus();
    });
  }

  /* Before anything is recorded: what happens to the answers, and an "I agree".
     Asked before every new interview (never remembered by the browser: a shared
     computer's next applicant must agree for themselves); going back to one already
     begun, the person agreed when they began it. */
  function consent() {
    return new Promise((resolve) => {
      const item = (b, text) => el("li", "", el("b", "", b), " " + text);
      const yes = el("button", "pj-go", "I agree, continue");
      yes.type = "button";
      const screen = el("main", "si cs",
        el("h1", "si-title", "Before you start"),
        el("ul", "cs-list",
          item("Del is an AI.", "It asks the questions aloud and listens. You can type your answers instead."),
          item("Your answers are recorded.", "The recording and a transcript are kept with your interview."),
          item("Who sees them:", "the funder\u2019s reviewers. Your answers go to OpenAI to turn speech into text and to help write the reviewers\u2019 summary."),
          item("People decide.", "Del gives no score. A reviewer makes the call.")),
        el("p", "cs-note", "Del is a hackathon prototype. Pause any time, or close the page to stop."),
        yes);
      yes.addEventListener("click", () => {
        screen.remove();
        resolve();
      });
      document.body.append(screen);
      yes.focus();
    });
  }

  /* Is the project asked for now? Only before a new interview: none yet, or "?new=1". */
  async function ready(limits, has) {
    const wantsNew = new URL(location.href).searchParams.has("new");
    if (wantsNew || !has) await consent();
    const prepared = limits && (wantsNew || !has) ? await projectScreen(limits, wantsNew && has) : null;
    window.DelVoice.mount(document.body, prepared);
  }

  function interview(user, limits, has, reviewer) {
    const again = el("button", "who-new", "New interview");
    again.type = "button";
    again.addEventListener("click", () => {
      window.DelVoice.pause();
      location.href = "/?new=1";
    });
    const out = el("button", "who-out", "Sign out");
    out.type = "button";
    out.addEventListener("click", async () => {
      out.disabled = true;
      window.DelVoice.pause();
      // Only signed out once the server says so: otherwise the session would
      // still be open on a shared computer while the page claimed it was not.
      let done = false;
      try { done = (await fetch("/api/auth/logout", { method: "POST", headers: WRITE })).ok; } catch (_) { /* offline */ }
      if (!done) {
        out.textContent = "Couldn't sign out. Try again";
        out.disabled = false;
        return;
      }
      try { localStorage.removeItem("del_voice_sid"); } catch (_) { /* private window */ }
      location.reload();
    });
    const name = el("span", "who-name", user.name || user.email);
    name.title = user.email;
    again.hidden = true;   // offered beside the orb, not on "Your project" (that is already a new one)
    const bar = el("header", "who", name);
    if (reviewer) {   // the funder's people only
      const review = el("a", "who-review", "Reviewer page");
      review.href = "/review";
      bar.append(review);
    }
    bar.append(again, out);
    document.body.append(bar);
    ready(limits, has).then(() => { again.hidden = false; });
  }

  async function main() {
    let cfg;
    try {
      const r = await fetch("/api/config");
      if (!r.ok) throw new Error(String(r.status));
      cfg = await r.json();
    } catch (_) {
      message("Can't reach the server. Reload to try again.");
      return;
    }
    if (!cfg.google_client_id) {   // local: no sign-in; the sitting is the one this browser remembers
      let mine = null;
      try { mine = localStorage.getItem("del_voice_sid"); } catch (_) { /* private window */ }
      ready(cfg.project, !!mine);
      return;
    }
    // Signed out in the middle of an interview (the session ended): back to the sign-in screen.
    window.addEventListener("delvoice:signedout", () => location.reload(), { once: true });
    let me = null, has = false, reviewer = false;
    try {
      const r = await fetch("/api/me");
      if (r.ok) ({ user: me, sitting: has, reviewer } = await r.json());
      else if (r.status !== 401) throw new Error(String(r.status));
    } catch (_) {
      message("Can't reach the server. Reload to try again.");
      return;
    }
    if (me) interview(me, cfg.project, !!has, !!reviewer);
    else signInScreen(cfg.google_client_id);
  }

  main();
})();
