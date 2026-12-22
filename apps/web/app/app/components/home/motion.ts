/** Shared motion values for the homepage (brief section 4). */

/** Same curve as --ease-glide in app.css. */
export const EASE_GLIDE = [0.22, 1, 0.36, 1] as const;

/** Scrolls to an element, smoothly unless the person asked for reduced motion. */
export function scrollToElement(el: Element, block: ScrollLogicalPosition = "start") {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block });
}

/** Scrolls to the top of the page, smoothly unless the person asked for reduced motion. */
export function scrollToTop() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
}
