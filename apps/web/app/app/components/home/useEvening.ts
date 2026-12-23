import { type RefObject, useEffect } from "react";
import { type Phase, phaseFromUrl } from "~/lib/phase";
import { useUi, useUiReady } from "~/state/ui";

/** The part has to fill more than half of the window: what is above it should be read by then. */
const MOSTLY_HERE = "0px 0px -55% 0px";

/**
 * Evening falls while `part` is in the window, and it is day again above it. It is only the hour on this
 * page: nothing is saved, and the light a visitor chose (or an address with ?tod=) is left alone. Pressing
 * the sun ends it, because that is a choice. Someone who asked for less motion keeps the day: the change of
 * a whole window's light is motion too.
 */
export function useEvening(part: RefObject<HTMLElement | null>) {
  const ready = useUiReady();
  const chosen = useUi((s) => s.lightChosen);
  useEffect(() => {
    const el = part.current;
    if (!el || !ready || chosen || phaseFromUrl(window.location.search)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const show = (phase: Phase) => {
      document.documentElement.setAttribute("data-phase", phase);
      useUi.getState().setPhase(phase);
    };
    const watch = new IntersectionObserver(
      ([seen]) => show(seen?.isIntersecting ? "night" : useUi.getState().light),
      { rootMargin: MOSTLY_HERE },
    );
    watch.observe(el);
    return () => {
      watch.disconnect();
      show(useUi.getState().light);
    };
  }, [part, ready, chosen]);
}
