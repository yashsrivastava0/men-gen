import { useEffect } from "react";
import { phaseFromUrl } from "~/lib/phase";
import { useUi } from "~/state/ui";

/**
 * Keeps the light in step: a ?tod= in the address (kept for the tab's session), else the visitor's
 * choice. Writes <html data-phase> and the store; the meadow and the glass follow it.
 */
export function PhaseSync() {
  const light = useUi((s) => s.light);
  const setPhase = useUi((s) => s.setPhase);

  useEffect(() => {
    const phase = phaseFromUrl(window.location.search) ?? light;
    document.documentElement.setAttribute("data-phase", phase);
    setPhase(phase);
  }, [light, setPhase]);

  return null;
}
