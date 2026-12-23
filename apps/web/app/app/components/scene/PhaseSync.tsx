import { useEffect } from "react";
import { phaseFromUrl, resolvePhase } from "~/lib/phase";
import { useUi } from "~/state/ui";

/**
 * Keeps the light of the day in step: ?tod= in the address, else the visitor's choice, else
 * their clock (checked every minute). Writes <html data-phase> and the store.
 */
export function PhaseSync() {
  const timeMode = useUi((s) => s.timeMode);
  const setPhase = useUi((s) => s.setPhase);

  useEffect(() => {
    const apply = () => {
      const phase = phaseFromUrl(window.location.search) ?? resolvePhase(timeMode);
      document.documentElement.setAttribute("data-phase", phase);
      setPhase(phase);
    };
    apply();
    const id = window.setInterval(apply, 60_000);
    return () => window.clearInterval(id);
  }, [timeMode, setPhase]);

  return null;
}
