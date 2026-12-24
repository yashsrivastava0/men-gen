// Sets the light (day or night) on <html> before the first paint, so the page never flashes the
// wrong sky. Same rules as app/lib/phase.ts (keep the two in step): a ?tod= in the address (kept for
// the tab's session), else the visitor's saved choice, else day, as in ChatGPT's V3 meadow.
(() => {
  const ok = new Set(["day", "night"]);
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
      const light = saved?.state?.light;
      if (light && ok.has(light)) phase = light;
    }
  } catch {
    // storage blocked: day
  }
  if (!phase) phase = "day";
  document.documentElement.setAttribute("data-phase", phase);
  // Fetch this light's photograph first, before the CSS and scripts: it is the first picture of the
  // page. The meadow (app/scene/living/meadow.ts) uses the same files. The pages of a project or an
  // example show the meadow out of focus, so there it is the small blurred picture.
  try {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    const soft = /^\/(app|examples)(\/|$)/.test(location.pathname) ? "-soft" : "";
    link.href = `/meadow/${phase}${soft}.webp`;
    link.setAttribute("fetchpriority", "high");
    document.head.appendChild(link);
  } catch {
    // no preload: the photograph still loads from the page
  }
})();
