/* Light or dark: follows the device until the person picks one, then remembers the pick.
   Loaded in <head>, before the styles are used, so the page never flashes the other colours.
   The button goes in #theme-slot when the page has one, else in the top-left corner. */
(function () {
  "use strict";
  const KEY = "del-theme";
  const root = document.documentElement;
  const device = window.matchMedia("(prefers-color-scheme: dark)");
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  } catch (_) { /* storage blocked: follow the device */ }
  const dark = () => (root.dataset.theme ? root.dataset.theme === "dark" : device.matches);

  const SVG = "http://www.w3.org/2000/svg";
  const SUN = "M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z";
  const MOON = "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z";

  function button() {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "theme-btn";
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG, "path");
    svg.append(path);
    b.append(svg);
    const draw = () => {
      const d = dark();
      path.setAttribute("d", d ? SUN : MOON);   // the icon shows where a press takes you
      b.setAttribute("aria-label", d ? "Switch to light mode" : "Switch to dark mode");
      b.title = d ? "Light mode" : "Dark mode";
    };
    b.addEventListener("click", () => {
      root.dataset.theme = dark() ? "light" : "dark";
      try { localStorage.setItem(KEY, root.dataset.theme); } catch (_) { /* this visit only */ }
      draw();
    });
    device.addEventListener("change", draw);
    draw();
    return b;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const b = button();
    const slot = document.getElementById("theme-slot");
    if (slot) slot.append(b);
    else { b.classList.add("is-corner"); document.body.append(b); }
  });
})();
