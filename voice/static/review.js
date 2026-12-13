/* The reviewer's page (/review): every interview, and one interview with Del's memo
   beside the answers it rests on. Everything the server sends is put on the page as
   text (textContent), never as markup: transcripts and descriptions are the
   applicant's words. An interview still going, or a memo being written, refreshes
   itself every few seconds; never while a recording is playing. */
(() => {
  "use strict";
  const WRITE = { "X-Requested-With": "del-voice" };
  const page = document.getElementById("page");
  const whoBar = document.getElementById("who");
  const POLL_MS = 5000, LIST_POLL_MS = 15000;
  let timer = null, lastJson = "";

  /* h("div.cls", {attrs}, ...children): an element; strings become text. */
  function h(spec, attrs, ...kids) {
    const [tag, ...cls] = spec.split(".");
    const e = document.createElement(tag || "div");
    if (cls.length) e.className = cls.join(" ");
    if (attrs && (typeof attrs !== "object" || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "data") Object.assign(e.dataset, v);
      else e.setAttribute(k, v === true ? "" : String(v));
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : String(k));
    return e;
  }

  async function api(path, opts = {}) {
    const r = await fetch(path, { credentials: "same-origin", ...opts });
    if (!r.ok) {
      let detail = "";
      try { detail = (await r.json()).detail || ""; } catch (_) { /* not JSON */ }
      throw Object.assign(new Error(detail || `HTTP ${r.status}`), { status: r.status });
    }
    return r.json();
  }

  const when = (t) => (t ? new Date(t * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");
  function ago(t) {
    if (!t) return "";
    const s = Math.max(0, Date.now() / 1000 - t);
    if (s < 90) return "just now";
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return when(t);
  }
  const initials = (who) => (who ? (who.name || who.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") : "?");
  const bars = (n, total) => h("span.bars", { "aria-hidden": "true" }, Array.from({ length: total }, (_, i) => h(i < n ? "i.on" : "i")));
  const RATING = { clear: "Clear", thin: "Thin", missing: "Missing", contradicted: "Contradicted" };

  function status(it) {
    if (!it.done) return ["live", "In progress"];
    return ({ ready: ["ready", "Memo ready"], writing: ["writing", "Memo being written"], failed: ["failed", "Memo failed"],
              none: ["none", "Finished, no memo"], unavailable: ["none", "Finished"] })[it.memo] || ["none", "Finished"];
  }
  const chip = ([s, label]) => h("span.chip", { data: { s } }, label);

  function whoLine(who) {
    return h("div.who-line", h("span.avatar", { "aria-hidden": "true" }, initials(who)),
      h("div.who-text", h("div.who-name", who ? who.name : "Not signed in"), who ? h("div.who-mail", who.email) : null));
  }

  function blank(title, text, ...more) {
    page.replaceChildren(h("section.blank", h("span.top-dot", { "aria-hidden": "true" }), h("h2", title), h("p", text), ...more));
  }

  function stop() { clearTimeout(timer); timer = null; }
  const playing = () => [...document.querySelectorAll("audio")].some((a) => !a.paused && !a.ended);

  // --- the list ---------------------------------------------------------------------
  async function list() {
    stop();
    let data;
    try { data = await api("/api/review/interviews"); } catch (e) { return failed(e); }
    const json = JSON.stringify(data);
    if (json !== lastJson) {
      lastJson = json;
      const rows = data.interviews;
      if (!rows.length) {
        blank("No interviews yet", "When an applicant starts talking to Del, their interview appears here, with answers as they land and the memo when it ends.",
          h("p", "Send them the interview page: ", h("a", { href: "/" }, location.origin + "/")));
      } else {
        page.replaceChildren(
          h("div.h", h("h1", "Interviews"), h("span", `${rows.length} · newest first`)),
          h("table.table", h("thead", h("tr", ["Applicant", "Started", "Answered", "Status"].map((t) => h("th", t)))),
            h("tbody", rows.map((it) => {
              const open = () => go(it.sid);
              return h("tr", { tabindex: 0, onclick: open, onkeydown: (e) => { if (e.key === "Enter") open(); }, "aria-label": `Open the interview of ${it.who ? it.who.name : "an applicant"}` },
                h("td", whoLine(it.who)), h("td", { title: when(it.started) }, ago(it.started)),
                h("td.num", bars(it.n, it.total), `${it.n}/${it.total}`), h("td", chip(status(it))));
            }))));
      }
    }
    timer = setTimeout(list, LIST_POLL_MS);
  }

  // --- one interview ---------------------------------------------------------------
  async function one(sid) {
    stop();
    let d;
    try { d = await api(`/api/review/interview?sid=${encodeURIComponent(sid)}`); } catch (e) { return failed(e); }
    const json = JSON.stringify(d);
    if (json !== lastJson && !playing()) {
      lastJson = json;
      const scroll = [window.scrollY, document.querySelector(".memo-col")?.scrollTop || 0];
      const opened = new Set([...document.querySelectorAll("details[open][data-k]")].map((x) => x.dataset.k));
      draw(d);
      document.querySelectorAll("details[data-k]").forEach((x) => { if (opened.has(x.dataset.k)) x.open = true; });
      window.scrollTo(0, scroll[0]);
      const col = document.querySelector(".memo-col");
      if (col) col.scrollTop = scroll[1];
    }
    if (!d.done || d.memo.state === "writing" || playing()) timer = setTimeout(() => one(sid), POLL_MS);
  }

  function draw(d) {
    const st = status({ done: d.done, memo: d.memo.state });
    const kind = d.kind === "project" ? "questions about their project" : d.kind === "general" ? "the funder's general questions" : "the standard questions";
    page.replaceChildren(
      h("button.link.back", { type: "button", onclick: () => go(null) }, "← All interviews"),
      h("div.d-head", h("span.avatar", { "aria-hidden": "true" }, initials(d.who)),
        h("div", h("h1.d-title", d.who ? d.who.name : "Not signed in"),
          h("p.d-meta", d.who ? h("span", d.who.email) : null, h("span", `Started ${when(d.started)}`),
            h("span", `${d.n} of ${d.total} answered`), h("span", kind))),
        chip(st)),
      ...(d.project ? [h("details.project", { data: { k: "project" } }, h("summary", "Their written description"), h("p", d.project))] : []),
      h("div.cols", h("div.memo-col", memoPanel(d)), h("div", answers(d))));
  }

  function memoPanel(d) {
    const m = d.memo;
    const answered = d.questions.filter((q) => q.answer).length;
    if (m.state === "unavailable") {
      return h("section.memo.is-wait", h("span.dot-idle", { "aria-hidden": "true" }),
        h("div", h("b", "No memo for this interview"), "It used the old fixed questions, which are tied to no funder's criteria."));
    }
    if (m.state === "writing") {
      return h("section.memo.is-wait", h("span.spin", { "aria-hidden": "true" }),
        h("div", h("b", "Del is writing the memo…"), `Reading ${answered} answers and searching the web for the nearest work. This takes a minute or two.`));
    }
    if (m.state !== "ready") {
      const btn = writeButton(d, answered ? `Write the memo now from ${answered} answer${answered === 1 ? "" : "s"}` : "Nothing answered yet", !answered);
      const why = m.state === "failed" ? "The memo could not be written. Try again." : d.done ? "The memo has not been written." : "The memo is written when the interview ends.";
      return h("section.memo.is-wait", h("span.dot-idle", { "aria-hidden": "true" }), h("div", h("b", "No memo yet"), why, h("div", btn)));
    }
    return memo(d, m, answered);
  }

  function writeButton(d, label, disabled) {
    const err = h("p.err", { hidden: true });
    const btn = h("button.pill-btn.go", { type: "button", disabled, onclick: async () => {
      btn.disabled = true;
      err.hidden = true;
      try {
        await api(`/api/review/memo?sid=${encodeURIComponent(d.sid)}`, { method: "POST", headers: WRITE });
        lastJson = "";
        one(d.sid);
      } catch (e) {
        err.textContent = e.message || "That did not work.";
        err.hidden = false;
        btn.disabled = false;
      }
    } }, label);
    return h("span", btn, err);
  }

  function memo(d, m, answered) {
    const M = m.memo;
    const nameOf = Object.fromEntries((d.criteria || []).map((c) => [c.id, c]));
    const qn = Object.fromEntries(d.questions.map((q) => [q.id, q.n]));
    const ref = (q) => h("button.qref", { type: "button", onclick: () => hit(q), "aria-label": `Go to answer ${qn[q]}` }, `Q${qn[q] ?? "?"}`);
    const kids = [
      h("div.memo-kicker", h("span.top-dot", { "aria-hidden": "true" }), "Del's memo"),
      h("p.memo-line", M.headline),
      h("h3", "What they propose"), h("p", M.proposal),
      h("h3", "Criterion by criterion"),
      ...M.criteria.map((c) => {
        const crit = nameOf[c.criterion] || { name: c.criterion };
        return h("div.crit",
          h("div.crit-top", h("span.crit-name", crit.name), h("span.chip", { data: { s: c.rating } }, RATING[c.rating] || c.rating)),
          h("p", c.finding),
          c.evidence.map((e) => h("p.quote", e.quote, ref(e.q))),
          h("p", h("span.lbl", "Another reading: "), c.rival),
          h("p", h("span.lbl", "Ask: "), c.ask_next),
          crit.says ? h("details", { data: { k: `says-${c.criterion}` } }, h("summary", "The funder's words"),
            h("p", `“${crit.says}” `, h("a", { href: crit.url, target: "_blank", rel: "noopener" }, "source"))) : null);
      }),
      h("h3", "Ask next"), h("ul.ask", M.ask_next.map((a) => h("li", a))),
    ];
    const cs = d.cases && M.closest_case ? d.cases[M.closest_case.case] : null;
    if (cs) {
      kids.push(h("h3", "Closest of the funder's published borderline cases"),
        h("p.case", h("b", `${cs.outcome}: `), cs.what, " ", h("a", { href: cs.url, target: "_blank", rel: "noopener" }, "source")),
        h("p.case", h("span.lbl", "Alike: "), M.closest_case.alike), h("p.case", h("span.lbl", "Not alike: "), M.closest_case.unlike));
    }
    kids.push(h("h3", "From the web"));
    if (M.research.length) {
      kids.push(h("ul", M.research.map((r) => h("li", h("span", r.finding, " ",
        h("a", { href: r.url, target: "_blank", rel: "noopener noreferrer" }, r.title || new URL(r.url).hostname),
        nameOf[r.criterion] ? h("span.muted", ` · ${nameOf[r.criterion].name}`) : null)))));
    } else kids.push(h("p.muted", "The search found nothing that bears on the criteria."));
    if (M.dropped && M.dropped.length) kids.push(h("p.muted", `${M.dropped.length} link${M.dropped.length === 1 ? "" : "s"} the search never returned ${M.dropped.length === 1 ? "was" : "were"} left out.`));
    if (d.human_only && d.human_only.length) {
      kids.push(h("h3", "Left to a person"),
        h("ul", d.human_only.map((x) => h("li", h("span", h("b", `${x.name}. `), x.why, " ", h("a", { href: x.url, target: "_blank", rel: "noopener" }, "source"))))));
    }
    const fresh = answered - (m.answers || 0);
    kids.push(h("div.memo-foot",
      `Written by ${m.model} from ${m.answers} answer${m.answers === 1 ? "" : "s"}, ${ago(m.t)}. Every quote was checked word for word against the transcript, and every link is one the search returned. `
      + "No score: the funder says its own scoring “lacks precision except at levels close to the funding threshold.”",
      fresh > 0 ? h("p.memo-new", `${fresh} answer${fresh === 1 ? "" : "s"} came in after this memo.`) : null,
      m.failed ? h("p.err", "The last try to write it again failed; this is the earlier memo.") : null,
      h("div", writeButton(d, "Write it again", false))));
    return h("section.memo", { "aria-label": "Del's memo" }, kids);
  }

  function answers(d) {
    const answered = d.questions.filter((q) => q.answer).length;
    return [
      h("div.ans-h", h("h2", "The answers"), h("span", `${answered} of ${d.total}`)),
      h("div.answers", d.questions.map((q) => {
        const now = q.open && !d.done;
        const label = [q.criterion_name, q.stage].filter(Boolean)[0] || "";
        if (!q.answer) {
          return h("article.ans.is-open" + (now ? ".is-now" : ""), { id: `q-${q.id}` },
            h("div.ans-top", h("span.ans-n", `Q${q.n}`), h("span.ans-stage", label)), h("p.ans-q", q.text),
            h("p.ans-wait", now ? "Being asked now" : "Not reached"));
        }
        const flags = [];
        if (q.again) flags.push(`Asked to hear the question again ×${q.again}`);
        if (q.unheard) flags.push(`Not heard the first time ×${q.unheard}`);
        return h("article.ans", { id: `q-${q.id}` },
          h("div.ans-top", h("span.ans-n", `Q${q.n}`), h("span.ans-stage", label)),
          h("p.ans-q", q.text),
          h("p.ans-said", q.answer.text),
          q.answer.audio ? h("audio", { controls: true, preload: "none", src: `/api/review/audio?sid=${encodeURIComponent(d.sid)}&f=${encodeURIComponent(q.answer.audio)}` }) : null,
          flags.length ? h("p.ans-flag", flags.join(" · ")) : null,
          q.listening_for ? h("p.ans-for", `Listening for: ${q.listening_for}`) : null);
      })),
    ];
  }

  function hit(q) {
    const el = document.getElementById(`q-${q}`);
    if (!el) return;
    el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    el.classList.add("is-hit");
    setTimeout(() => el.classList.remove("is-hit"), 1800);
  }

  function failed(e) {
    stop();
    if (e.status === 401) return signIn();
    if (e.status === 403) return blank("This page is for the funder's reviewers", "Your account is not on the reviewers' list. Your own interview is on the interview page.", h("a.pill-btn", { href: "/" }, "Go to my interview"));
    if (e.status === 404) return blank("No such interview", "It may have been removed.", h("button.pill-btn", { type: "button", onclick: () => go(null) }, "All interviews"));
    blank("Something went wrong", e.message || "The page could not load.", h("button.pill-btn", { type: "button", onclick: route }, "Try again"));
  }

  function signIn() {
    whoBar.replaceChildren();
    blank("Sign in first", "Sign in with Google on the interview page, then come back to this address.", h("a.pill-btn.go", { href: "/" }, "Sign in"));
  }

  function go(sid) {
    const url = new URL(location.href);
    if (sid) url.searchParams.set("sid", sid); else url.searchParams.delete("sid");
    history.pushState(null, "", url);
    lastJson = "";
    window.scrollTo(0, 0);
    route();
  }

  function route() {
    const sid = new URLSearchParams(location.search).get("sid");
    return sid ? one(sid) : list();
  }

  async function boot() {
    let me;
    try {
      const r = await fetch("/api/me", { credentials: "same-origin" });
      if (r.status === 401) return signIn();
      me = await r.json();
    } catch (e) { return failed(e); }
    if (me.user) {
      whoBar.replaceChildren(h("span", me.user.email), h("a.pill-btn", { href: "/" }, "Interview page"),
        h("button.pill-btn", { type: "button", onclick: async () => {
          try { await api("/api/auth/logout", { method: "POST", headers: WRITE }); } finally { location.reload(); }
        } }, "Sign out"));
    }
    if (!me.reviewer) return failed({ status: 403 });
    window.addEventListener("popstate", () => { lastJson = ""; route(); });
    route();
  }

  boot();
})();
