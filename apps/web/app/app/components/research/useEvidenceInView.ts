import { type RefObject, useEffect, useRef } from "react";
import { useStill } from "~/lib/media";
import type { ResearchChange } from "~/session/types";
import { useEvidence } from "./evidence";

/** Long enough to mean it: passing over a suggestion on the way to another moves nothing. */
const MEANT = 260;
/** After someone has scrolled the page themselves it is theirs for a while. */
const HANDS_OFF = 1200;
/** The strip on top covers this much. */
const TOP = 104;

/**
 * Brings the findings behind a suggestion into view: when it is pointed at and none of them can be seen,
 * or at once when it was asked for. Only the page of findings scrolls.
 */
export function useEvidenceInView(
  scroller: RefObject<HTMLElement | null>,
  changes: readonly Pick<ResearchChange, "id" | "factIds">[] | undefined,
): void {
  const change = useEvidence((s) => s.change);
  const asked = useEvidence((s) => s.toFacts);
  const still = useStill();
  const touched = useRef(0);

  useEffect(() => {
    const box = scroller.current;
    if (!box || !changes) return;
    const mine = () => {
      touched.current = Date.now();
    };
    const how = ["wheel", "touchmove", "keydown"] as const;
    for (const e of how) box.addEventListener(e, mine, { passive: true });
    return () => {
      for (const e of how) box.removeEventListener(e, mine);
    };
  }, [scroller, changes]);

  useEffect(() => {
    const box = scroller.current;
    const ids = changes?.find((c) => c.id === change)?.factIds;
    if (!box || !ids) return;
    const wanted = asked?.change === change;
    const go = () => {
      const frame = box.getBoundingClientRect();
      const places = ids.flatMap(
        (id) => document.getElementById(`fact-${id}`)?.getBoundingClientRect() ?? [],
      );
      const seen = places.some((p) => p.top >= frame.top + TOP - 8 && p.bottom <= frame.bottom);
      const first = places.sort((a, b) => a.top - b.top)[0];
      if (!first || seen || (!wanted && Date.now() - touched.current < HANDS_OFF)) return;
      box.scrollTo({
        top: box.scrollTop + first.top - frame.top - Math.max(TOP + 12, frame.height * 0.28),
        behavior: still ? "auto" : "smooth",
      });
    };
    const later = window.setTimeout(go, wanted ? 0 : MEANT);
    return () => window.clearTimeout(later);
  }, [change, asked, changes, scroller, still]);

  // a finger does not point: what it picked out stays until the next tap
  useEffect(() => {
    if (!asked) return;
    const clear = () => useEvidence.getState().clear();
    const wait = window.setTimeout(() => window.addEventListener("pointerdown", clear, { once: true }), 0);
    return () => {
      window.clearTimeout(wait);
      window.removeEventListener("pointerdown", clear);
    };
  }, [asked]);
  useEffect(() => () => useEvidence.getState().clear(), []);
}
