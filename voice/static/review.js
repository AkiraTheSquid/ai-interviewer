/* The reviewer's page (/review): every interview, and one interview with Del's memo
   beside the answers it rests on. The reviewer records a call of their own first; the
   server sends Del's memo only after that (reviewers shown others' scores move toward
   them), and then shows where the two point different ways. Everything the server sends is put on the page as
   text (textContent), never as markup: transcripts and descriptions are the
   applicant's words. An interview still going, or a memo being written, refreshes
   itself every few seconds; never while a recording is playing. */
(() => {
  "use strict";
  const WRITE = { "X-Requested-With": "del-voice" };
  const page = document.getElementById("page");
  const whoBar = document.getElementById("who");
  const POLL_MS = 5000, LIST_POLL_MS = 15000;
  let timer = null, lastJson = "", turn = 0;   // turn: which page is current; a reply for an older one is dropped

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
    for (const k of kids.flat(Infinity)) if (k != null && k !== false) e.append(k instanceof Node ? k : String(k));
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
  /* The name shown for an applicant: Google gives one nearly always; the email stands in when it does not. */
  const whoName = (who) => (who ? who.name || who.email || "Unnamed" : "Not signed in");
  // The applicant as the reviewer is shown them: under the name they gave on the application, when
  // they gave one (the account's address stays beside it), else under the account's name.
  const person = (who, given) => (given ? { name: given, email: who ? who.email : "" } : who);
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
      h("div.who-text", h("div.who-name", whoName(who)), who ? h("div.who-mail", who.email) : null));
  }

  /* Put these on the page. A null among them is skipped: replaceChildren alone would write the word "null". */
  const show = (...kids) => page.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));

  function blank(title, text, ...more) {
    show(h("section.blank", h("span.top-dot", { "aria-hidden": "true" }), h("h2", title), h("p", text), ...more));
  }

  function stop() { clearTimeout(timer); timer = null; }
  const playing = () => [...document.querySelectorAll("audio")].some((a) => !a.paused && !a.ended);

  // --- the menu --------------------------------------------------------------------
  // /sample: the same page, public, showing one made-up application instead of the funder's own.
  const SAMPLE_PAGE = location.pathname === "/sample";
  const side = document.getElementById("side");
  function mark(view) {
    side.querySelectorAll("a[data-go]").forEach((a) => {
      if (a.dataset.go === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-go]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || document.body.classList.contains("is-out") || SAMPLE_PAGE) return;
    e.preventDefault();
    goView(a.dataset.go === "list" ? null : a.dataset.go);
  });

  // --- the list: tabs, search, filter, sort ------------------------------------------
  const TABS = [["judge", "To judge"], ["live", "In progress"], ["judged", "Judged"], ["short", "Considering"], ["all", "All"]];
  /* The reviewer's own desk: a private note on an application, whether they are considering it, its place in their order. */
  const deskSet = (sid, body) => api(`/api/review/desk?sid=${encodeURIComponent(sid)}`,
    { method: "POST", headers: { ...WRITE, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const inTab = {
    short: (it) => it.rank != null,
    judge: (it) => it.done && it.memo !== "unavailable" && !it.judged,
    live: (it) => !it.done,
    judged: (it) => it.judged,
    all: () => true,
  };
  const FILTERS = [["any", "All statuses"], ["ready", "Memo ready"], ["writing", "Memo being written"], ["nomemo", "No memo yet"]];
  const passes = { any: () => true, ready: (it) => it.memo === "ready", writing: (it) => it.memo === "writing",
    nomemo: (it) => !["ready", "writing"].includes(it.memo) };
  const SORTS = [["new", "Newest first"], ["old", "Oldest first"], ["name", "Name A\u2013Z"], ["most", "Most answered"], ["rated", "Your proposal rating"]];
  const name = (it) => (it.who || it.name ? whoName(person(it.who, it.name)) : "");
  const sorts = {
    new: (a, b) => (b.started || 0) - (a.started || 0),
    old: (a, b) => (a.started || 0) - (b.started || 0),
    name: (a, b) => name(a).localeCompare(name(b)) || (b.started || 0) - (a.started || 0),
    most: (a, b) => b.n - a.n || (b.started || 0) - (a.started || 0),
    rated: (a, b) => (b.rating || 0) - (a.rating || 0) || (b.started || 0) - (a.started || 0),
  };
  /* A link the applicant gave is opened only when it is plainly a web address. */
  const isLink = (x) => typeof x === "string" && /^https?:\/\/\S+$/i.test(x);
  const RATINGS = [1, 2, 3, 4, 5];
  const KIND = { project: "Their project", general: "Funder's general", standard: "Standard" };
  const day = (t) => (t ? new Date(t * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "\u2014");
  const ui = { tab: null, q: "", filter: "any", sort: "new" };
  let rows = [], funder = null, drawRows = null;

  function picker(icon, label, options, value, onchange) {
    const sel = h("select", { "aria-label": label, onchange: (e) => onchange(e.target.value) },
      options.map(([v, t]) => { const o = h("option", { value: v }, t); if (v === value) o.selected = true; return o; }));
    return h("label.sel", svg(icon), sel);
  }
  function svg(d) {
    const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", d); s.append(p);
    return s;
  }
  const ICON = { search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4-4", filter: "M4 6h16M7 12h10M10 18h4",
    sort: "M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" };

  function listPage() {
    const counts = Object.fromEntries(TABS.map(([k]) => [k, rows.filter(inTab[k]).length]));
    if (ui.tab == null) ui.tab = counts.judge ? "judge" : "all";
    const tabs = h("div.tabs", { role: "tablist", "aria-label": "Applications" }, TABS.map(([k, t]) =>
      h("button.tab", { type: "button", role: "tab", "aria-selected": String(ui.tab === k), data: { tab: k },
        onclick: () => { ui.tab = k; tabs.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === k))); drawRows(); } },
        t, h("span.n", String(counts[k])))));
    const search = h("input", { type: "search", placeholder: "Search applicants or projects", "aria-label": "Search applicants or projects", value: ui.q,
      oninput: (e) => { ui.q = e.target.value; drawRows(); } });
    const body = h("div");
    drawRows = () => {
      const q = ui.q.trim().toLowerCase();
      const shown = rows.filter(inTab[ui.tab]).filter(passes[ui.filter])
        .filter((it) => !q || [name(it), it.who && it.who.name, it.who && it.who.email, it.title, it.about].some((x) => x && x.toLowerCase().includes(q)))
        .sort(ui.tab === "short" ? (a, b) => a.rank - b.rank : sorts[ui.sort]);   // Considering: in the reviewer's own order
      if (!shown.length) {
        body.replaceChildren(h("p.none", q || ui.filter !== "any" ? "Nothing matches. Clear the search or the filter."
          : ui.tab === "short" ? "Star an application to consider it." : "Nothing here yet."));
        return;
      }
      const last = Math.max(0, ...rows.map((it) => it.rank || 0));
      body.replaceChildren(h("table.table", h("thead", h("tr", ["Applicant and project", "Proposal", "Funding", "Questions", "Answered", "Status", "Last activity"].map((t) => h("th", t)),
        h("th", { "aria-label": "Considering" }))),
        h("tbody", shown.map((it) => {
          const on = it.rank != null;
          const act = (change) => async (e) => {   // the row's own click would open the application
            e.stopPropagation();
            try { await deskSet(it.sid, change); } catch (_) { /* not saved: the redraw below shows what is */ }
            lastJson = "";
            list();
          };
          const mv = (by, label, glyph, off) => h("button.mv", { type: "button", "aria-label": label, title: label, disabled: off, onclick: act({ move: by }) }, glyph);
          const considering = h("td.desk-c",
            ui.tab === "short" ? [mv(-1, "Move up", "\u25b2", it.rank === 1), mv(1, "Move down", "\u25bc", it.rank === last)] : null,
            h("button.star", { type: "button", "aria-pressed": String(on), "aria-label": on ? "Stop considering" : "Consider", title: on ? "Stop considering" : "Consider",
              onclick: act({ considering: !on }) }, on ? "\u2605" : "\u2606"));
          // The written proposal (their own document): open it, read it there, then rate it here.
          const rate = h("select.rate", { "aria-label": "Your rating of the proposal", title: "Your rating of the proposal",
            onclick: (e) => e.stopPropagation(), onchange: (e) => act({ rating: Number(e.target.value) })(e) },
            h("option", { value: "0" }, "Rate"), RATINGS.map((n) => { const o = h("option", { value: String(n) }, `${n} / 5`); o.selected = it.rating === n; return o; }));
          const doc = isLink(it.proposal)
            ? h("td.doc-c", h("a.doc", { href: it.proposal, target: "_blank", rel: "noopener noreferrer", onclick: (e) => e.stopPropagation() }, "Open \u2197"), rate)
            : h("td.doc-c", h("span.dash", { "aria-label": "No proposal link" }, "\u2013"));
          // The name is a real link (keyboard, new tab, copy address); a plain click anywhere on the row opens it too.
          const open = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); go(it.sid); };
          return h("tr", { onclick: open },
            h("td", h("div.who-row", ui.tab === "short" ? h("span.rank", `#${it.rank}`) : null,
              h("div.who-text", h("a.who-name", { href: `/review?sid=${encodeURIComponent(it.sid)}` }, whoName(person(it.who, it.name))),
              it.title || it.about ? h("div.who-about", { title: it.title || it.about }, it.title || it.about) : null,
              // The account they signed in with: always on the row when the name above is one they typed.
              it.who && (it.name || !(it.title || it.about)) ? h("div.who-mail", { title: "The Google account they signed in with" }, it.who.email) : null))),
            doc,
            h("td", it.funding ? h("span.fund", { title: it.funding }, it.funding) : h("span.dash", { "aria-label": "Not given" }, "\u2013")),
            h("td", KIND[it.kind] || it.kind),
            h("td.num", bars(it.n, it.total), `${it.n}/${it.total}`),
            h("td", chip(status(it)), it.judged ? h("span.chip", { data: { s: "judged" } }, "You judged") : null,
              it.noted ? h("span.chip", { data: { s: "judged" }, title: "You have notes on this one" }, "Notes") : null),
            h("td", h("span.date", { title: when(it.last || it.started) }, day(it.last || it.started))),
            considering);
        }))));
    };
    show(
      funder ? h("p.eyebrow", funder) : null,
      h("div.ph", h("h1", "Applications"), h("span.live", "Live data")),
      tabs,
      h("div.bar", h("label.search", svg(ICON.search), search),
        picker(ICON.filter, "Filter by status", FILTERS, ui.filter, (v) => { ui.filter = v; drawRows(); }),
        picker(ICON.sort, "Sort", SORTS, ui.sort, (v) => { ui.sort = v; drawRows(); })),
      body);
    drawRows();
  }

  async function list() {
    stop();
    mark("list");
    const mine = turn;
    let data;
    try { data = await api("/api/review/interviews"); } catch (e) { return mine === turn ? failed(e) : undefined; }
    if (mine !== turn) return;
    const json = JSON.stringify(data);
    if (json !== lastJson) {
      const first = lastJson === "";
      lastJson = json;
      rows = data.interviews;
      funder = data.funder;
      if (!rows.length) {
        blank("No interviews yet", "When an applicant starts talking to Del, their interview appears here, with answers as they land and the memo when it ends.",
          h("p", "Send them the interview page: ", h("a", { href: "/" }, location.origin + "/")));
      } else if (first || !page.querySelector(".tabs")) {
        listPage();
      } else {
        const counts = Object.fromEntries(TABS.map(([k]) => [k, rows.filter(inTab[k]).length]));
        page.querySelectorAll(".tab").forEach((b) => { b.querySelector(".n").textContent = String(counts[b.dataset.tab]); });
        drawRows();   // the search box keeps its text and focus
      }
    }
    timer = setTimeout(list, LIST_POLL_MS);
  }

  // --- the framework --------------------------------------------------------------------
  const WEIGHT = [["high", "Key"], ["normal", "Normal"], ["ignore", "Set aside"]];
  async function framework() {
    stop();
    mark("framework");
    const mine = turn;
    let f;
    try { f = await api("/api/review/framework"); } catch (e) { return mine === turn ? failed(e) : undefined; }
    if (mine !== turn) return;
    if (!f.funder) return blank("No framework", "This site runs without a funder's criteria, so interviews use the standard questions.");
    const [lo, hi] = f.scale;
    // How the reviewers weigh the funder's criteria: theirs to set, and Del's memos follow it.
    const tune = Object.fromEntries(f.criteria.map((c) => [c.id, { weight: c.weight, looks_for: c.looks_for }]));
    const said = h("span.muted", { role: "status" }, f.changed && f.changed.t ? `Changed ${ago(f.changed.t)}${f.changed.by ? ` by ${f.changed.by.name || f.changed.by.email}` : ""}` : "");
    const save = h("button.pill-btn.go", { type: "button", disabled: true, onclick: async () => {
      save.disabled = true;
      try {
        await api("/api/review/framework", { method: "POST", headers: { ...WRITE, "Content-Type": "application/json" }, body: JSON.stringify({ criteria: tune }) });
        said.textContent = "Saved. New memos follow it.";
      } catch (e) {
        said.textContent = e.message || "Not saved. Try again.";
        save.disabled = false;
      }
    } }, "Save");
    const dirty = () => { save.disabled = false; said.textContent = ""; };
    const tuner = (c, card) => {
      const seg = h("div.seg", { role: "radiogroup", "aria-label": `How much it matters: ${c.name}` }, WEIGHT.map(([k, t]) =>
        h("button", { type: "button", role: "radio", "aria-checked": String(tune[c.id].weight === k), data: { w: k }, onclick: () => {
          tune[c.id].weight = k;
          seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.w === k)));
          card.dataset.w = k;
          dirty();
        } }, t)));
      return h("div.fw-tune", seg, h("input.fw-look", { type: "text", maxlength: 300, placeholder: "What you look for (optional)",
        "aria-label": `What you look for: ${c.name}`, value: c.looks_for, oninput: (e) => { tune[c.id].looks_for = e.target.value; dirty(); } }));
    };
    show(
      h("p.eyebrow", f.funder),
      h("div.ph", h("h1", "Evaluation framework"), h("span.fw-save", said, save)),
      f.about ? h("p.fw-about", f.about) : null,
      h("div.fw-meta",
        h("span", h("b", String(f.criteria.length)), "criteria, each rated on its own"),
        h("span", h("b", `${signed(lo)} to ${signed(hi)}`), "the funder\u2019s own scale, for your call"),
        h("span", h("b", String(f.cases)), "published borderline cases to compare with"),
        h("span", h("b", "0"), "weighted scores: nothing is added up")),
      h("div.fw",
        h("p.fw-left", "Set how much each one matters to you. Del\u2019s memos follow it; the interview questions stay the same."),
        f.criteria.map((c, i) => {
          const card = h("article.fw-c", { data: { w: c.weight } },
            h("div.fw-top", h("span.fw-n", String(i + 1).padStart(2, "0")), h("h3", c.name),
              h("span.fw-asked", { data: { a: c.asked || "no" } }, c.asked === "yes" ? "Asked in the interview" : c.asked === "partly" ? "Partly from the interview" : "From documents")),
            h("p.fw-says", `\u201c${c.says}\u201d `, h("a", { href: c.url, target: "_blank", rel: "noopener" }, "source")),
            c.find_out ? h("p.fw-out", `Del listens for: ${c.find_out}`) : null);
          card.append(tuner(c, card));
          return card;
        }),
        f.human_only.length ? [h("h2", "Left to a person"), h("p.fw-left", "Del does not rate these. The funder says a person must judge them."),
          f.human_only.map((x) => h("article.fw-c", h("div.fw-top", h("h3", x.name)), h("p.fw-says", x.why, " ", h("a", { href: x.url, target: "_blank", rel: "noopener" }, "source"))))] : null));
  }

  // --- the guide, and the public sample ---------------------------------------------------
  const STEPS = [
    ["The applicant talks to Del", "About ten questions on their own project, spoken or typed."],
    ["You read or listen", "Every answer, as a transcript and a recording."],
    ["You judge first", "Record your own call. Del\u2019s memo stays hidden until you do."],
    ["Then Del\u2019s memo", "Evidence per criterion, in the applicant\u2019s words. The final call is yours."],
  ];
  const steps = () => h("ol.guide", { "aria-label": "How a review goes" }, STEPS.map(([b, t]) => h("li", h("b", b), h("span", t))));

  function guide() {
    stop();
    mark("guide");
    show(
      h("div.ph", h("h1", "Guide")),
      steps(),
      h("p.guide-more", h("a.pill-btn", { href: "/sample" }, "See a sample memo")));
  }

  async function sample() {
    document.body.classList.add("is-sample");
    document.title = "Del \u00b7 sample memo";
    document.getElementById("nav-sample").setAttribute("aria-current", "page");
    document.getElementById("side-foot").textContent = "Sample \u00b7 a made-up applicant \u00b7 Del\u2019s real output";
    let d;
    try { d = await api("/api/sample"); } catch (_) {
      return blank("No sample here", "This site has no sample application to show.", h("a.pill-btn", { href: "/" }, "Back to Del"));
    }
    draw(d);
    page.prepend(h("section.sample-top",
      h("p.sample-tag", h("b", "Sample"), "A made-up applicant, with answers we typed. The questions and the memo are Del\u2019s real output for them."),
      steps()));
  }

  // --- one interview ---------------------------------------------------------------
  async function one(sid) {
    stop();
    mark("list");
    const mine = turn;
    let d;
    try { d = await api(`/api/review/interview?sid=${encodeURIComponent(sid)}`); } catch (e) { return mine === turn ? failed(e) : undefined; }
    if (mine !== turn) return;
    const json = JSON.stringify(d);
    if (json !== lastJson && !playing() && !document.querySelector("form[data-dirty]")) {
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

  /* The application's short answers, as the applicant gave them: nothing here is checked.
     A link is a link only when it is plainly a web address; anything else stays text. */
  function application(a, d) {
    if (!a) return null;
    const row = (label, value) => (value ? [h("dt", label), h("dd", value)] : []);
    const link = (x, text) => (isLink(x) ? h("a", { href: x, target: "_blank", rel: "noopener noreferrer" }, text || x) : x);
    // Their written proposal, and the reviewer's own rating of it (not on the public sample: it has no reviewer).
    const rating = () => {
      const seg = h("span.seg.rate-seg", { role: "radiogroup", "aria-label": "Your rating of the proposal" }, RATINGS.map((n) =>
        h("button", { type: "button", role: "radio", "aria-checked": String(d.desk.rating === n), onclick: async () => {
          const to = d.desk.rating === n ? 0 : n;   // the one picked, clicked again, takes it back
          try { d.desk = { ...d.desk, ...(await deskSet(d.sid, { rating: to })) }; } catch (_) { return; }
          seg.replaceWith(rating());
        } }, String(n))));
      return seg;
    };
    const proposal = a.proposal ? [h("dt", "Proposal"), h("dd.doc-row", link(a.proposal, "Open the proposal \u2197"),
      d && d.desk && isLink(a.proposal) ? [h("span.muted", "Your rating"), rating()] : null)] : [];
    return h("section.appl", { "aria-label": "Application" },
      h("h2", "Application", h("i.self", "Self-reported")),
      h("dl", row("Name", a.name), row("Project", a.title), proposal, row("Funding requested", a.funding), row("Duration", a.duration),
        a.links && a.links.length ? [h("dt", "Links"), h("dd", a.links.map((x) => h("div", link(x))))] : []));
  }

  /* Consider it or not: the star, with its place in the reviewer's order once it is on. */
  function consider(d) {
    if (!d.desk) return null;   // the public sample has no reviewer
    const on = d.desk.rank != null;
    const btn = h("button.consider", { type: "button", "aria-pressed": String(on), onclick: async () => {
      btn.disabled = true;
      try { d.desk = { ...d.desk, ...(await deskSet(d.sid, { considering: !on })) }; } catch (_) { btn.disabled = false; return; }
      btn.replaceWith(consider(d));   // in place: a redraw would drop a judgment half filled in
    } }, on ? `\u2605 Considering \u00b7 #${d.desk.rank} of ${d.desk.of}` : "\u2606 Consider");
    return btn;
  }

  /* The reviewer's own notes on this application: private, never sent to the applicant, another reviewer or the model. */
  function notes(d) {
    if (!d.desk) return null;
    const box = h("textarea", { rows: 3, maxlength: 2000, placeholder: "Only you see this", "aria-label": "Your notes" });
    box.value = d.desk.note;
    const said = h("span.muted", { role: "status" }, d.desk.note && d.desk.t ? `Saved ${ago(d.desk.t)}` : "");
    const save = h("button.pill-btn", { type: "submit", disabled: true }, "Save");
    const form = h("form.note-form", box, h("div.note-row", save, said));
    box.addEventListener("input", () => { form.dataset.dirty = "1"; save.disabled = false; said.textContent = ""; });   // data-dirty: no redraw over unsaved words
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      save.disabled = true;
      try {
        d.desk = { ...d.desk, ...(await deskSet(d.sid, { note: box.value })) };
        delete form.dataset.dirty;
        said.textContent = d.desk.note ? "Saved" : "Removed";
      } catch (x) {
        said.textContent = x.message || "Not saved. Try again.";
        save.disabled = false;
      }
    });
    const box2 = h("details.project.notes", { data: { k: "notes" } }, h("summary", "Your notes", h("i.self", "Private")), form);
    box2.open = Boolean(d.desk.note);
    return box2;
  }

  function draw(d) {
    const st = status({ done: d.done, memo: d.memo.state });
    const kind = d.kind === "project" ? "questions about their project" : d.kind === "general" ? "the funder's general questions" : "the standard questions";
    const given = d.application && d.application.name, as = person(d.who, given);
    // A name they typed is theirs to give; the account they signed in with stays in view beside it.
    const account = d.who && (given && d.who.name && d.who.name !== given ? `${d.who.name} · ${d.who.email}` : d.who.email);
    show(
      h("nav.crumb", { "aria-label": "Breadcrumb" }, h("button", { type: "button", onclick: () => go(null) }, "Applications"), h("span", { "aria-hidden": "true" }, "/"),
        h("span", whoName(as))),
      h("div.d-head", h("span.avatar", { "aria-hidden": "true" }, initials(as)),
        h("div", h("h1.d-title", whoName(as)),
          h("p.d-meta", account ? h("span", { title: "The Google account they signed in with" }, account) : null, h("span", `Started ${when(d.started)}`),
            h("span", `${d.n} of ${d.total} answered`), h("span", kind))),
        chip(st), consider(d)),
      application(d.application, d),
      ...(d.project ? [h("details.project", { data: { k: "project" } }, h("summary", "Their written description"), h("p", d.project))] : []),
      notes(d),
      h("div.cols", h("div.memo-col", memoPanel(d)), h("div.ans-col", answers(d))));
  }

  function memoPanel(d) {
    const m = d.memo;
    const answered = d.questions.filter((q) => q.answer).length;
    if (m.state === "unavailable") {
      return h("section.memo.is-wait", h("span.dot-idle", { "aria-hidden": "true" }),
        h("div", h("b", "No memo for this interview"), "It used the old fixed questions, which are tied to no funder's criteria."));
    }
    // The sample has no reviewer: the memo is shown, with a word on where it would be on a real application.
    if (d.sample) return [h("p.judge-lock.sample-lock", "\ud83d\udd12 On a real application this memo stays hidden until you record your own call."), memoState(d, m, answered)];
    if (!d.mine) return judgePanel(d);
    return [yourCall(d), m.state === "ready" ? differ(d, m.memo) : null, memoState(d, m, answered),
      m.state === "ready" || d.mine.final ? finalCall(d) : null];
  }

  function memoState(d, m, answered) {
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

  // --- judge first --------------------------------------------------------------------
  const signed = (n) => (n > 0 ? `+${n}` : String(n));
  const critName = (d, id) => (d.criteria.find((c) => c.id === id) || { name: id }).name;

  function judgePanel(d) {
    const hidden = h("p.judge-lock", "🔒 Del's memo stays hidden until you record your own call. Read or listen to the answers first.");
    if (!d.done) {
      return h("section.memo.judge.is-wait", h("span.dot-idle", { "aria-hidden": "true" }),
        h("div", h("b", "Your judgment comes first"), "You can judge once the interview has ended.", hidden));
    }
    const [lo, hi] = d.scale || [-5, 5];
    const v = { call: null, drivers: [], stances: {} };
    const why = h("textarea", { rows: 3, maxlength: 1000, placeholder: "One or two sentences: what decided it for you", "aria-label": "Why" });
    const err = h("p.err", { hidden: true });
    const save = h("button.pill-btn.go", { type: "submit", disabled: true }, "Save and show Del's memo");
    const form = h("form.memo.judge", { "aria-label": "Your judgment" });
    const touched = () => { form.dataset.dirty = "1"; save.disabled = v.call == null || !v.drivers.length || !why.value.trim(); };
    const pick = (group, btn) => { group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn))); };
    const calls = h("div.call-row", { role: "group", "aria-label": "Your call" },
      Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((n) => {
        const b = h("button.call", { type: "button", "aria-pressed": "false", onclick: () => { v.call = n; pick(calls, b); touched(); } }, signed(n));
        return b;
      }));
    const drivers = h("div.chips", d.criteria.map((c) => {
      const b = h("button.pick", { type: "button", "aria-pressed": "false", onclick: () => {
        const on = v.drivers.includes(c.id);
        if (!on && v.drivers.length >= 2) return;
        v.drivers = on ? v.drivers.filter((x) => x !== c.id) : [...v.drivers, c.id];
        b.setAttribute("aria-pressed", String(!on));
        touched();
      } }, c.name);
      return b;
    }));
    const marks = h("details.marks", h("summary", "Mark criteria as you see them (optional)"),
      h("p.muted", "Where you mark one, Del's rating of it is checked against yours."),
      d.criteria.map((c) => {
        const row = h("div.mark-row", h("span", c.name));
        const grp = h("span.mark-btns", { role: "group", "aria-label": c.name },
          [["supports", "Supports"], ["concern", "Concern"]].map(([k, label]) => {
            const b = h("button.pick", { type: "button", "aria-pressed": "false", onclick: () => {
              if (v.stances[c.id] === k) { delete v.stances[c.id]; b.setAttribute("aria-pressed", "false"); }
              else { v.stances[c.id] = k; pick(grp, b); }
              touched();
            } }, label);
            return b;
          }));
        row.append(grp);
        return row;
      }));
    why.addEventListener("input", touched);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      save.disabled = true;
      err.hidden = true;
      try {
        await api(`/api/review/judgment?sid=${encodeURIComponent(d.sid)}`, { method: "POST", headers: { ...WRITE, "Content-Type": "application/json" },
          body: JSON.stringify({ call: v.call, drivers: v.drivers, why: why.value.trim(), stances: v.stances }) });
        delete form.dataset.dirty;
        lastJson = "";
        await one(d.sid);
        const col = document.querySelector(".memo-col");   // show the call and the comparison, not the form's old place
        if (col) { col.scrollTop = 0; if (col.getBoundingClientRect().top < 0) col.scrollIntoView({ block: "start" }); }
      } catch (x) {
        err.textContent = x.message || "That did not work.";
        err.hidden = false;
        save.disabled = false;
      }
    });
    form.append(
      h("div.memo-kicker", h("span.top-dot", { "aria-hidden": "true" }), "Your judgment"),
      h("p.muted", "Recorded before you see Del's memo. It cannot be changed afterwards."),
      h("h3", "Your call"), h("p.muted", `${d.funder || "The funder"}'s own scale, ${signed(lo)} to ${signed(hi)}`), calls,
      h("h3", "What decided it"), h("p.muted", "One or two of the funder's criteria"), drivers,
      h("h3", "Why"), why, marks, h("div.judge-go", save), err, hidden);
    return form;
  }

  function yourCall(d) {
    const j = d.mine;
    return h("section.memo.mine", { "aria-label": "Your judgment" },
      h("div.memo-kicker", h("span.top-dot", { "aria-hidden": "true" }), "Your judgment"),
      h("p.mine-line", h("b.call-big", signed(j.call)), " · decided by ", j.drivers.map((id) => critName(d, id)).join(" and ")),
      h("p", j.why),
      h("p.muted", `Recorded ${ago(j.t)}, before Del's memo was shown.`),
      j.final ? h("p.mine-final", "Final call after the memo: ", h("b", signed(j.final.call)), " ", moved(j)) : null);
  }

  const moved = (j) => (j.final.call === j.call ? "(unchanged)" : `(changed from ${signed(j.call)})`);

  /* After the memo: the reviewer's final call. The first stays on record beside it, so the
     page shows whether Del's memo moved them, and by how much. */
  function finalCall(d) {
    const j = d.mine;
    if (j.final) {
      const same = j.final.call === j.call;
      return h("section.memo.final" + (same ? "" : ".is-moved"), { id: "final", "aria-label": "Your final call" },
        h("div.memo-kicker", h("span.top-dot", { "aria-hidden": "true" }), "Your final call"),
        h("p.mine-line", h("b.call-big", signed(j.final.call)), " ",
          same ? h("span.moved", "Unchanged from your first call") : h("span.moved", `Changed from ${signed(j.call)}, your first call`)),
        h("p", j.final.why),
        h("p.muted", `Recorded ${ago(j.final.t)}, after reading Del's memo.`));
    }
    const [lo, hi] = d.scale || [-5, 5];
    const v = { call: null };
    const why = h("textarea", { rows: 2, maxlength: 1000, placeholder: "What, if anything, the memo changed for you", "aria-label": "Why" });
    const err = h("p.err", { hidden: true });
    const save = h("button.pill-btn.go", { type: "submit", disabled: true }, "Save final call");
    const form = h("form.memo.final", { id: "final", "aria-label": "Your final call" });
    const touched = () => { form.dataset.dirty = "1"; save.disabled = v.call == null || !why.value.trim(); };
    const calls = h("div.call-row", { role: "group", "aria-label": "Your final call" },
      Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((n) => {
        const b = h("button.call", { type: "button", "aria-pressed": "false", data: n === j.call ? { first: "1" } : {}, title: n === j.call ? "Your first call" : null,
          onclick: () => { v.call = n; calls.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); touched(); } }, signed(n));
        return b;
      }));
    why.addEventListener("input", touched);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      save.disabled = true;
      err.hidden = true;
      try {
        await api(`/api/review/final?sid=${encodeURIComponent(d.sid)}`, { method: "POST", headers: { ...WRITE, "Content-Type": "application/json" },
          body: JSON.stringify({ call: v.call, why: why.value.trim() }) });
        delete form.dataset.dirty;
        lastJson = "";
        await one(d.sid);
        const f = document.getElementById("final");
        if (f) f.scrollIntoView({ block: "nearest" });
      } catch (x) {
        err.textContent = x.message || "That did not work.";
        err.hidden = false;
        save.disabled = false;
      }
    });
    form.append(
      h("div.memo-kicker", h("span.top-dot", { "aria-hidden": "true" }), "Your final call"),
      h("p.muted", `Now that you have read Del's memo. Your first call (${signed(j.call)}, outlined) stays on record beside it.`),
      calls, why, h("div.judge-go", save), err);
    return form;
  }

  /* Where the reviewer and Del point different ways: a criterion the reviewer marked
     "supports" that Del found missing or contradicted, or "concern" where Del found it
     clear; and a deciding criterion that cuts against the call (a fund-side call resting
     on something Del found missing or contradicted, a no-side call resting on something clear). */
  function differ(d, M) {
    const j = d.mine, rated = Object.fromEntries(M.criteria.map((c) => [c.criterion, c.rating]));
    const out = [];
    for (const [id, st] of Object.entries(j.stances || {})) {
      const r = rated[id];
      if ((st === "supports" && (r === "missing" || r === "contradicted")) || (st === "concern" && r === "clear")) {
        out.push([id, `You marked it ${st === "supports" ? "as support" : "as a concern"}; Del rated it ${RATING[r]}.`]);
      }
    }
    for (const id of j.drivers) {
      const r = rated[id];
      if (out.some(([x]) => x === id)) continue;
      if (j.call > 0 && (r === "missing" || r === "contradicted")) out.push([id, `Your ${signed(j.call)} rests on it; Del rated it ${RATING[r]}.`]);
      else if (j.call < 0 && r === "clear") out.push([id, `Your ${signed(j.call)} rests on it; Del rated it Clear.`]);
    }
    const jump = (id) => () => {
      const el = document.getElementById(`crit-${id}`);
      if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("is-hit"); setTimeout(() => el.classList.remove("is-hit"), 1800); }
    };
    return h("section.memo.differ" + (out.length ? ".is-on" : ""), { "aria-label": "Where you and Del differ" },
      h("h3", out.length ? `Where you and Del differ (${out.length})` : "Where you and Del differ"),
      out.length
        ? h("ul", out.map(([id, text]) => h("li", h("button.link", { type: "button", onclick: jump(id) }, critName(d, id)), `: ${text}`)))
        : h("p.muted", "None. On the criteria you named or marked, Del points the same way you do."),
      h("p.muted", "Your deciding criteria as Del rated them: " +
        j.drivers.map((id) => `${critName(d, id)}: ${RATING[rated[id]] || "not rated"}`).join("; ")));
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
    // The reviewers' settings this memo was written with: their key criteria first, the ones they set aside named.
    const tune = m.tune || {}, key = (id) => (tune[id] || {}).weight === "high";
    const rated = [...M.criteria].sort((a, b) => key(b.criterion) - key(a.criterion));
    const aside = (d.criteria || []).filter((c) => (tune[c.id] || {}).weight === "ignore" && !M.criteria.some((x) => x.criterion === c.id));
    const kids = [
      h("div.memo-kicker", h("span.top-dot", { "aria-hidden": "true" }), "Del's memo", tools(d, M)),
      m.stale && !d.sample ? h("div.memo-stale", "The framework changed after this memo was written.", writeButton(d, "Write it again", false)) : null,
      h("p.memo-line", M.headline),
      h("h3", "What they propose"), h("p", M.proposal),
      h("h3", "Criterion by criterion"),
      h("p.self-note", "Quotes are the applicant\u2019s own words: self-reported, not checked against anything else."),
      ...rated.map((c) => {
        const crit = nameOf[c.criterion] || { name: c.criterion }, look = (tune[c.criterion] || {}).looks_for;
        return h("div.crit", { id: `crit-${c.criterion}` },
          h("div.crit-top", h("span.crit-name", crit.name, key(c.criterion) ? h("i.self.key", { title: "Reviewers marked this criterion as key" }, "Key") : null),
            h("span.chip", { data: { s: c.rating } }, RATING[c.rating] || c.rating)),
          look ? h("p.look", h("span.lbl", "Reviewers look for: "), look) : null,
          h("p", c.finding),
          c.evidence.map((e) => h("p.quote", e.quote, ref(e.q), h("span.self", "Self-reported"))),
          h("p", h("span.lbl", "Another reading: "), c.rival),
          h("p", h("span.lbl", "Ask: "), c.ask_next),
          crit.says ? h("details", { data: { k: `says-${c.criterion}` } }, h("summary", "The funder's words"),
            h("p", `“${crit.says}” `, h("a", { href: crit.url, target: "_blank", rel: "noopener" }, "source"))) : null);
      }),
      aside.length ? h("p.muted.aside", `Set aside by reviewers, not rated: ${aside.map((c) => c.name).join("; ")}.`) : null,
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
      d.sample ? null : h("div", writeButton(d, "Write it again", false))));
    return h("section.memo", { "aria-label": "Del's memo" }, kids);
  }

  /* Copy (plain text, for an email or a doc) and Print (the memo column alone, review.css @media print). */
  function tools(d, M) {
    const copy = h("button.tool", { type: "button", onclick: async () => {
      try { await navigator.clipboard.writeText(memoText(d, M)); copy.textContent = "Copied"; }
      catch (_) { copy.textContent = "Copy failed"; }
      setTimeout(() => { copy.textContent = "Copy"; }, 1800);
    } }, "Copy");
    return h("span.memo-tools", copy, h("button.tool", { type: "button", onclick: () => window.print() }, "Print"));
  }

  function memoText(d, M) {
    const nameOf = Object.fromEntries((d.criteria || []).map((c) => [c.id, c.name]));
    const qn = Object.fromEntries(d.questions.map((q) => [q.id, q.n]));
    const j = d.mine, out = [];
    const p = person(d.who, d.application && d.application.name);
    out.push(`Del's memo: ${p ? whoName(p) + (p.email ? ` <${p.email}>` : "") : "interview"}`, M.headline, "");
    if (j) {
      out.push(`Your first call: ${signed(j.call)} (decided by ${j.drivers.map((id) => nameOf[id] || id).join(" and ")}). ${j.why}`);
      if (j.final) out.push(`Your final call: ${signed(j.final.call)} ${moved(j)}. ${j.final.why}`);
      out.push("");
    }
    out.push("What they propose", M.proposal, "", "Criterion by criterion (quotes are self-reported, not checked)");
    for (const c of M.criteria) {
      out.push("", `${nameOf[c.criterion] || c.criterion}: ${RATING[c.rating] || c.rating}`, c.finding);
      for (const e of c.evidence) out.push(`  "${e.quote}" (Q${qn[e.q] ?? "?"}, self-reported)`);
      out.push(`Another reading: ${c.rival}`, `Ask: ${c.ask_next}`);
    }
    out.push("", "Ask next", ...M.ask_next.map((a) => `- ${a}`));
    if (M.research.length) out.push("", "From the web", ...M.research.map((r) => `- ${r.finding} ${r.url}`));
    out.push("", "No score: Del rates each criterion and a person makes the call.");
    return out.join("\n");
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
        if (q.answer.typed) flags.push("Typed, not spoken");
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

  /* Signed out: what the page is for, and Google's button right here (back in on this page). */
  async function signIn() {
    whoBar.replaceChildren();
    const btn = h("div.g-btn"), err = h("p.err", { role: "alert" });
    document.body.classList.add("is-out");   // no menu until signed in; reload on sign-in clears it
    show(h("section.hero",
      h("div.orb3.hero-orb", { "aria-hidden": "true" },
        h("div.ribs", h("i.rib"), h("i.rib"), h("i.rib"), h("i.rib")), h("span.orb3-rim")),
      h("h1", "Del for reviewers"),
      h("p.hero-line", "Hear each applicant in their own words. Judge first, then see Del's read."),
      h("ol.steps",
        h("li", h("b", "Listen"), h("span", "Their answers, in their voice")),
        h("li", h("b", "Judge"), h("span", "Your call, before any AI")),
        h("li", h("b", "Compare"), h("span", "Del's memo, and where you differ"))),
      h("div.sign-card", btn, err),
      h("p.hero-foot", h("a", { href: "/sample" }, "See a sample memo"), " \u00b7 Applying for a grant? ", h("a", { href: "/" }, "Start your interview"))));
    let busy = false;
    const signedIn = async (answer) => {
      if (busy) return;
      busy = true;
      err.textContent = "";
      try {
        await api("/api/auth/google", { method: "POST", headers: { ...WRITE, "Content-Type": "application/json" },
          body: JSON.stringify({ credential: answer.credential }) });
        location.reload();
      } catch (x) {
        err.textContent = x.message || "Sign-in did not go through. Try again.";
        busy = false;
      }
    };
    try {
      const cfg = await api("/api/config");
      if (!cfg.google_client_id) throw new Error("no client id");
      await new Promise((ok, no) => {
        const tag = document.createElement("script");
        tag.src = "https://accounts.google.com/gsi/client";
        tag.async = true;
        tag.onload = ok;
        tag.onerror = no;
        document.head.append(tag);
      });
      window.google.accounts.id.initialize({ client_id: cfg.google_client_id, callback: signedIn, auto_select: false });
      window.google.accounts.id.renderButton(btn, { theme: "outline", size: "large", shape: "pill", text: "signin_with", width: 260 });
    } catch (_) {
      err.textContent = "Google's sign-in button did not load. Check your connection or blocker, then reload.";
    }
  }

  function goView(view) {
    const url = new URL(location.href);
    url.searchParams.delete("sid");
    if (view) url.searchParams.set("view", view); else url.searchParams.delete("view");
    history.pushState(null, "", url);
    lastJson = "";
    window.scrollTo(0, 0);
    route();
  }

  function go(sid) {
    const url = new URL(location.href);
    url.searchParams.delete("view");
    if (sid) url.searchParams.set("sid", sid); else url.searchParams.delete("sid");
    history.pushState(null, "", url);
    lastJson = "";
    window.scrollTo(0, 0);
    route();
  }

  function route() {
    turn += 1;
    const q = new URLSearchParams(location.search);
    if (q.get("sid")) return one(q.get("sid"));
    const view = q.get("view");
    return view === "framework" ? framework() : view === "guide" ? guide() : list();
  }

  async function boot() {
    if (SAMPLE_PAGE) return sample();
    let me;
    try {
      const r = await fetch("/api/me", { credentials: "same-origin" });
      if (r.status === 401) return signIn();
      me = await r.json();
    } catch (e) { return failed(e); }
    if (me.user) {
      whoBar.replaceChildren(
        h("span.me", { title: me.user.email }, h("span.me-dot", { "aria-hidden": "true" }, initials(me.user)),
          h("span.me-t", h("b", me.user.name || me.user.email), h("small", me.reviewer ? "Evaluator" : "Applicant"))),
        h("button.ghost", { type: "button", onclick: async () => {
          try { await api("/api/auth/logout", { method: "POST", headers: WRITE }); } finally { location.reload(); }
        } }, "Sign out"));
    }
    if (!me.reviewer) return failed({ status: 403 });
    window.addEventListener("popstate", () => { lastJson = ""; route(); });
    route();
  }

  boot();
})();
