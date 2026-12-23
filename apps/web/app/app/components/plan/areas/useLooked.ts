import { useMemo } from "react";
import { usePage } from "~/components/studio/desk";
import { useProjects } from "~/session/projects";
import { useSession } from "~/session/session";
import type { PlanIndex } from "../planIndex";

/** From this many areas on nobody reads the plan in one go. */
const MANY = 10;
const NONE: string[] = [];

/** The areas the person has ticked off while reading. Only for them: nobody else sees it, nothing waits for it. */
export interface Looked {
  areas: ReadonlySet<string>;
  toggle: (areaId: string) => void;
}

/** Null when there is nothing to tick off: a plan that is read at a glance, or an example. */
export function useLooked(index: PlanIndex): Looked | null {
  const { readOnly } = usePage();
  const { id } = useSession();
  const saved = useProjects((s) => s.projects[id]?.looked) ?? NONE;
  const needed = !readOnly && index.areas.filter((a) => a.screens.length > 0).length >= MANY;
  return useMemo(() => {
    if (!needed) return null;
    const areas = new Set(saved);
    return {
      areas,
      toggle: (areaId) => {
        const next = new Set(areas);
        if (!next.delete(areaId)) next.add(areaId);
        useProjects.getState().update(id, { looked: [...next] });
      },
    };
  }, [needed, saved, id]);
}
