/* The page around the orb: who is signed in.

   Sign-in is with Google only (ported from the AIS-Match app). Google's own
   script draws the button and hands back a signed credential; the server
   checks it and sets a session cookie. When the server has no Google client
   set (local use), there is no sign-in and the orb is simply shown. */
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

  async function signInScreen(clientId) {
    const btn = el("div", "si-btn");
    btn.id = "g-btn";
    const err = el("p", "si-err");
    err.setAttribute("role", "alert");
    document.body.append(el("main", "si",
      el("div", "si-dot"),
      el("h1", "si-title", "Del"),
      el("p", "si-note", "A short spoken interview about your project. Sign in to begin."),
      btn, err));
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

  function interview(user) {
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
    document.body.append(el("header", "who", name, out));
    window.DelVoice.mount(document.body);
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
    if (!cfg.google_client_id) { window.DelVoice.mount(document.body); return; }   // local: no sign-in
    // Signed out in the middle of an interview (the session ended): back to the sign-in screen.
    window.addEventListener("delvoice:signedout", () => location.reload(), { once: true });
    let me = null;
    try {
      const r = await fetch("/api/me");
      if (r.ok) me = (await r.json()).user;
      else if (r.status !== 401) throw new Error(String(r.status));
    } catch (_) {
      message("Can't reach the server. Reload to try again.");
      return;
    }
    if (me) interview(me);
    else signInScreen(cfg.google_client_id);
  }

  main();
})();
