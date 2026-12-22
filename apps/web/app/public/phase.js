// Sets the light of the day on <html> before the first paint, so the page never flashes
// the wrong sky. Same rules as app/lib/phase.ts (keep the two in step).
// Order: ?tod= in the address (kept for the tab's session), the visitor's saved choice, their clock.
(() => {
  const ok = new Set(["dawn", "day", "golden", "night"]);
  let phase = null;
  try {
    const q = new URLSearchParams(location.search).get("tod");
    if (q && ok.has(q)) {
      phase = q;
      sessionStorage.setItem("mobigen-tod", q);
    }
    if (!phase) {
      const kept = sessionStorage.getItem("mobigen-tod");
      if (kept && ok.has(kept)) phase = kept;
    }
    if (!phase) {
      const saved = JSON.parse(localStorage.getItem("mobigen-ui") || "null");
      const mode = saved?.state?.timeMode;
      if (mode && ok.has(mode)) phase = mode;
    }
  } catch {
    // storage blocked: fall through to the clock
  }
  if (!phase) {
    const now = new Date();
    const h = now.getHours() + now.getMinutes() / 60;
    phase = h >= 5 && h < 8 ? "dawn" : h >= 8 && h < 17 ? "day" : h >= 17 && h < 19.5 ? "golden" : "night";
  }
  document.documentElement.setAttribute("data-phase", phase);
  // Fetch this light's still poster first, before the CSS and scripts: it is the first picture
  // of the background. Same choice as app/scene/poster.ts (keep the query and names in step).
  try {
    const shape = window.matchMedia("(max-aspect-ratio: 21/25)").matches
      ? "-tall"
      : window.matchMedia("(min-aspect-ratio: 19/10)").matches
        ? "-wide"
        : "";
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = `/scene/poster-${phase}${shape}.jpg`;
    link.setAttribute("fetchpriority", "high");
    document.head.appendChild(link);
  } catch {
    // no preload: the poster still loads from the CSS
  }
})();
