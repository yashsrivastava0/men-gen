import { useEffect } from "react";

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
