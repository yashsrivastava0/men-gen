import { useEffect } from "react";

/** Shared motion values for the homepage (brief section 4). */

/** Same curve as --ease-glide in app.css. */
export const EASE_GLIDE = [0.22, 1, 0.36, 1] as const;

/**
 * In the first screen the phone's base sinks into the glass box: the part under the box fades,
 * so the glass shows a soft hint of the phone instead of a bright blur. `fade` is 1 in the hero
 * and 0 while composing; at 0 the mask is removed, so the phone's own shadow is not clipped.
 */
export function phoneMask(fade: number): string {
  if (fade < 0.01) return "none";
  const f = Math.min(1, fade).toFixed(3);
  return `linear-gradient(to bottom, #000 calc(100% - 104px * ${f}), rgb(0 0 0 / calc(1 - 0.82 * ${f})) calc(100% - 40px * ${f}))`;
}

/**
 * Text on the sky rises out of a soft blur when it scrolls into view. It stays fully opaque, so
 * it is readable without script and passes contrast checks before it is seen.
 */
export const revealText = (delay = 0) => ({
  initial: { y: 22, filter: "blur(10px)" },
  whileInView: { y: 0, filter: "blur(0px)" },
  viewport: { once: true, margin: "0px 0px -10% 0px" },
  transition: { duration: 0.8, ease: EASE_GLIDE, delay },
});

/** Glass pieces only rise (a filter on them, or a parent, would cut their backdrop blur). */
export const revealRise = (delay = 0) => ({
  initial: { y: 18 },
  whileInView: { y: 0 },
  viewport: { once: true, margin: "0px 0px -10% 0px" },
  transition: { duration: 0.8, ease: EASE_GLIDE, delay },
});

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

/**
 * Links to a section of this page ("/#how", "#examples") scroll there smoothly instead of
 * jumping, and the address keeps the hash. Other links are left alone.
 */
export function useSmoothHashLinks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== "_self")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || !url.hash)
        return;
      const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!el) return;
      e.preventDefault();
      scrollToElement(el);
      window.history.replaceState(window.history.state, "", url.hash);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
}
