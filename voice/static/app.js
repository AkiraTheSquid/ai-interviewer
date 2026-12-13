/* The page around the orb: who is signed in, and the applicant's project.
   The frame (top bar, the steps on the left) is in index.html and shell.css, the same
   as the reviewer's page; each screen here is drawn into #stage.

   Sign-in is with Google only (ported from the AIS-Match app). Google's own
   script draws the button and hands back a signed credential; the server
   checks it and sets a session cookie. When the server has no Google client
   set (local use), there is no sign-in and the orb is simply shown.

   Before a new interview the applicant may fill in a short application (a
   description of the project, and its title, funding, duration and links). The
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

  const stage = document.getElementById("stage");
  const roleNav = document.getElementById("role");
  const head = (title) => el("header", "pg-h", el("p", "eyebrow", "Research interview"), el("h1", "", title));

  function message(text) {
    stage.append(el("main", "pg", el("header", "pg-h", el("h1", "", "Del")), el("p", "pg-note", text)));
  }

  /* The steps on the left: the one being done now, and a tick on those before it. */
  function step(now) {
    const items = [...document.querySelectorAll("#steps li")];
    const at = items.findIndex((li) => li.dataset.step === now);
    items.forEach((li, i) => {
      if (i === at) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      if (i < at) li.dataset.done = "1"; else delete li.dataset.done;
    });
    document.getElementById("side").hidden = false;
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

  const link = (href, text, cls) => { const a = el("a", cls, text); a.href = href; return a; };

  async function signInScreen(clientId) {
    const btn = el("div", "si-btn");
    btn.id = "g-btn";
    const err = el("p", "si-err");
    err.setAttribute("role", "alert");
    /* The front page, on one screen: Del's orb, what Del is, a door for each kind of visitor
       (the applicant signs in here; reviewers have their own page and sign-in), and a pill
       that cycles the three findings the reviewer side is built on. */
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
    roleNav.hidden = false;
    stage.append(el("main", "home",
      deco(el("div", "orb3", el("div", "ribs", el("i", "rib"), el("i", "rib"), el("i", "rib"), el("i", "rib")), el("span", "orb3-rim"))),
      el("p", "home-hello", "Hi, I\u2019m Del"),
      el("h1", "home-title", "Hear every applicant.", el("br"), "Judge before the AI does."),
      el("p", "home-sub", "Reviewers can\u2019t interview hundreds of applicants. Del can, in depth, so your time goes into judging, not reading. The decision stays yours."),
      el("div", "doors",
        el("section", "door", el("h2", "", "Applying for a grant"), btn, err),
        el("section", "door", el("h2", "", "Reviewing for a funder"), link("/review", "Open reviewer page \u2192", "door-go"),
          link("/sample", "See a sample memo", "door-more"))),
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

  /* "Application": resolves when the orb may be shown, with the id of the
     sitting prepared for it (null = skipped). `back`: there is an interview
     to go back to (the applicant asked for a new one). */
  function projectScreen(limits, back) {
    return new Promise((resolve) => {
      const box = el("textarea", "pj-text");
      box.maxLength = limits.max;
      box.rows = 5;
      box.placeholder = "What you plan to do, why it matters, what you have done so far, and what the money is for.";
      box.id = "ap-text";
      // The short answers beside the description: all optional, kept with the interview for the reviewer.
      // Del reads the title, funding and duration with the description; the name and links are the reviewer's only.
      const field = (id, label, node, hint) => {
        node.id = id;
        const l = el("label", "ap-f", el("span", "ap-l", label, ...(hint ? [el("small", "", hint)] : [])), node);
        l.htmlFor = id;
        return l;
      };
      const input = (max, placeholder) => {
        const i = el("input", "ap-in");
        i.type = "text"; i.maxLength = max; i.placeholder = placeholder; i.autocomplete = "off";
        return i;
      };
      const name = input(80, "First and last name");
      name.autocomplete = "name";
      const title = input(140, "A few words"), funding = input(60, "$30,000"), duration = input(60, "4 months");
      const proposal = input(500, "https://docs.google.com/\u2026");
      proposal.type = "url"; proposal.inputMode = "url";
      const links = el("textarea", "ap-in");
      links.rows = 2; links.maxLength = 1000; links.placeholder = "https://\u2026";
      const go = el("button", "pj-go", "Prepare my interview");
      const skip = el("button", "pj-skip", "Skip this: ask me general questions");
      const err = el("p", "si-err");
      err.setAttribute("role", "alert");
      const foot = el("div", "card-foot", skip);
      if (back) foot.append(link("/", "Back to the interview I started", "pj-back"));
      foot.append(go);
      const screen = el("main", "pg pj", head("Application"),
        el("section", "card",
          // Whose criteria the questions follow, and that this is not an application to that fund.
          ...(limits.funder ? [el("p", "ap-fund", el("span", "", "Criteria"), el("b", "", limits.funder),
            el("small", "", "A prototype: not run by the fund, and not an application to it."))] : []),
          el("p", "pg-note", "Del reads this and asks about it, aloud. The reviewer sees it too."),
          el("div", "ap-row", field("ap-name", "Your name", name), field("ap-title", "Project title", title)),
          field("ap-text", "Short description", box),
          el("div", "ap-row", field("ap-funding", "Funding requested", funding), field("ap-duration", "Duration", duration)),
          field("ap-proposal", "Proposal link", proposal, "Optional. A Google Doc the reviewer can comment on."),
          field("ap-links", "Links", links, "Optional, one per line. For the reviewer: Del does not open them."),
          err, foot));
      for (const b of [go, skip]) b.type = "button";
      const done = (sid) => { screen.remove(); resolve(sid || null); };
      const busy = (on) => {
        go.disabled = skip.disabled = on;
        for (const f of [box, name, title, funding, duration, proposal, links]) f.readOnly = on;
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
          const r = await fetch("/api/voice/project", { method: "POST", headers: WRITE, body: JSON.stringify({ text, name: name.value, title: title.value, funding: funding.value, duration: duration.value, links: links.value, proposal: proposal.value }) });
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
      step("project");
      stage.append(screen);
      name.focus();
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
      const screen = el("main", "pg cs", head("Before you start"),
        el("section", "card",
          el("ul", "cs-list",
            item("Del is an AI.", "It asks the questions aloud and listens. You can type your answers instead."),
            item("Your answers are recorded.", "The recording and a transcript are kept with your interview."),
            item("Who sees them:", "the funder\u2019s reviewers. Your answers go to OpenAI to turn speech into text and to help write the reviewers\u2019 summary."),
            item("People decide.", "Del gives no score. A reviewer makes the call.")),
          el("div", "card-foot",
            el("p", "cs-note", "Del is a hackathon prototype. Pause any time, or close the page to stop."),
            yes)));
      yes.addEventListener("click", () => {
        screen.remove();
        resolve();
      });
      step("consent");
      stage.append(screen);
      yes.focus();
    });
  }

  /* Is the project asked for now? Only before a new interview: none yet, or "?new=1". */
  async function ready(limits, has) {
    const wantsNew = new URL(location.href).searchParams.has("new");
    if (wantsNew || !has) await consent();
    if (!limits) document.querySelector('#steps [data-step="project"]').hidden = true;   // no funder: nothing to describe
    const prepared = limits && (wantsNew || !has) ? await projectScreen(limits, wantsNew && has) : null;
    step("interview");
    window.DelVoice.mount(stage, prepared);
  }

  function interview(user, limits, has, reviewer) {
    const again = el("button", "pill-btn", "New interview");
    again.type = "button";
    again.addEventListener("click", () => {
      window.DelVoice.pause();
      location.href = "/?new=1";
    });
    const out = el("button", "ghost", "Sign out");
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
    const shown = user.name || user.email;
    const initials = shown.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
    const dot = el("span", "me-dot", initials);
    dot.setAttribute("aria-hidden", "true");
    const me = el("span", "me", dot, el("span", "me-t", el("b", "", shown), el("small", "", "Applicant")));
    me.title = user.email;
    again.hidden = true;   // offered beside the orb, not on "Your project" (that is already a new one)
    roleNav.hidden = !reviewer;   // Applicant | Evaluator: the funder's people only
    document.getElementById("who").append(me, again, out);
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
      roleNav.hidden = false;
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
