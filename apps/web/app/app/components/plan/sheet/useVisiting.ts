import { useCallback, useEffect, useRef, useState } from "react";
import type { PlanNavigation } from "../address";

/**
 * The way to an area from anywhere in the plan. The map may still be behind another view or a screen, and the
 * router brings it back in its own time: `show` is called once `there` says that it can be seen.
 */
export function useVisiting(there: boolean, open: PlanNavigation["open"], show: (areaId: string) => void) {
  const [visiting, setVisiting] = useState<string | null>(null);
  const latest = useRef(show);
  latest.current = show;
  useEffect(() => {
    if (visiting === null || !there) return;
    latest.current(visiting);
    setVisiting(null);
  }, [visiting, there]);
  return useCallback(
    (areaId: string) => {
      setVisiting(areaId);
      if (!there) open({ view: "map", screen: null, step: null });
    },
    [there, open],
  );
}
