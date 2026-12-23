import { useMemo } from "react";
import { usePage } from "~/components/studio/desk";
import { useStudio } from "~/session/session";
import type { PlanDoc, PlanPhase } from "~/session/types";
import { type PlanIndex, readPlan } from "./planIndex";

const NONE: string[] = [];

/** The features to share out between the first version and later, as long as the person has not done it. */
export function useChoosing() {
  const { readOnly } = usePage();
  const releases = useStudio((s) => s.plan?.releases ?? null);
  return releases && !releases.chosen && !readOnly ? releases : null;
}

/** The plan as far as it is known now, looked up once. */
export interface PlanNow {
  /** Null until the areas and screens are decided. */
  index: PlanIndex | null;
  /** The finished plan. Null while it is being written. */
  doc: PlanDoc | null;
  phase: PlanPhase;
  /** The screens that are written; the others only have a name and a place. */
  written: ReadonlySet<string>;
}

export function usePlan(): PlanNow {
  const outline = useStudio((s) => s.plan?.outline ?? null);
  const doc = useStudio((s) => s.plan?.doc ?? null);
  const phase = useStudio((s) => s.plan?.phase ?? "reading");
  const writtenIds = useStudio((s) => s.plan?.written ?? NONE);
  const waiting = useStudio((s) => s.plan?.releases?.chosen ?? NONE);
  const index = useMemo(() => outline && readPlan(outline, waiting), [outline, waiting]);
  const written = useMemo(() => new Set(writtenIds), [writtenIds]);
  return useMemo(() => ({ index, doc, phase, written }), [index, doc, phase, written]);
}
