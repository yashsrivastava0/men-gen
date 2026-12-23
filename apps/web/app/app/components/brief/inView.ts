import { type RefObject, useLayoutEffect } from "react";

/**
 * While a part opens (<Fold> takes 0.3 s) its end stays in view: the page scrolls along, just as far as
 * needed. The part's `scroll-margin` says how much air it wants. Returns how to stop.
 */
export function keepInView(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return;
  const watch = new ResizeObserver(() => el.scrollIntoView({ block: "nearest" }));
  watch.observe(el);
  const over = window.setTimeout(() => watch.disconnect(), 360);
  return () => {
    window.clearTimeout(over);
    watch.disconnect();
  };
}

/**
 * The left column follows its newest words. Something to decide is read from its beginning, though: when
 * it arrives while the page is open, its beginning stays in view.
 */
export function useBeginsInView(ref: RefObject<HTMLElement | null>, there: boolean): void {
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el && scrollerOf(el);
    if (!there || !el || !box) return;
    // runs right after the column has followed its end, and before anything is painted
    const watch = new ResizeObserver(() => {
      if (el.getBoundingClientRect().top < box.getBoundingClientRect().top)
        el.scrollIntoView({ block: "start" });
    });
    watch.observe(box);
    const over = window.setTimeout(() => watch.disconnect(), 700);
    return () => {
      window.clearTimeout(over);
      watch.disconnect();
    };
  }, [ref, there]);
}

function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let box = el.parentElement; box; box = box.parentElement)
    if (/auto|scroll/.test(getComputedStyle(box).overflowY)) return box;
  return null;
}
