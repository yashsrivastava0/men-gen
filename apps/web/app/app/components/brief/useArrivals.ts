import { type RefObject, useLayoutEffect, useRef } from "react";
import { useStill } from "~/lib/media";
import { arrive, fadeIn, type Places, rememberPlaces, travel } from "./travel";

/**
 * How lines get to their places: from the answers when the Brief has just been written, and up or down
 * when only some of them are shown. Returns what to call around a change of `shown`.
 */
export function useArrivals(
  page: RefObject<HTMLElement | null>,
  scroller: RefObject<HTMLElement | null>,
  /** Where the answers lay while the Brief was being written; empty when nobody was watching. */
  written: RefObject<Places>,
  shown: unknown,
): (change: () => void) => void {
  const still = useStill();
  const before = useRef<Places | null>(null);

  useLayoutEffect(() => {
    const root = page.current;
    const from = written.current;
    if (!root || from.size === 0) return;
    written.current = new Map();
    if (still) return fadeIn(root);
    let slips = 0;
    for (const el of root.querySelectorAll<HTMLElement>("[data-line], [data-arrive]")) {
      const old = from.get(el.dataset.line ?? "");
      if (old) travel(el, old, { delay: 0.018 * slips++, lifted: true });
      // the rest comes in section by section, from the top, while the slips are still landing
      else arrive(el, Math.floor(el.offsetTop / 160), 0.34);
    }
  }, [page, written, still]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs when other lines are shown
  useLayoutEffect(() => {
    const root = page.current;
    const box = scroller.current?.getBoundingClientRect();
    const old = before.current;
    before.current = null;
    if (!root || !box || !old) return;
    if (still) return fadeIn(root);
    let order = 0;
    for (const el of root.querySelectorAll<HTMLElement>("[data-line]")) {
      const from = old.get(el.dataset.line ?? "");
      if (el.getBoundingClientRect().top > box.bottom) break;
      if (from && from.top < box.bottom + 200) travel(el, from, { seconds: 0.42 });
      else arrive(el, order++);
    }
  }, [shown]);

  return (change) => {
    before.current = new Map();
    rememberPlaces(page.current, before.current);
    change();
  };
}
