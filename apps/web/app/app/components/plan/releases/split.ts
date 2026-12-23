import type { PlanScreen, PlanState } from "~/session/types";

export type Releases = NonNullable<PlanState["releases"]>;

export interface Feature {
  id: string;
  name: string;
  /** Why we would let it wait. */
  why?: string;
  /** We suggest it for later. */
  suggested: boolean;
  /** How many screens it is on. */
  screens: number;
}

/** Everything there is to decide about, in the order the plan names it. */
export function featuresOf({ first, later }: Releases, screens: readonly PlanScreen[]): Feature[] {
  const on = (id: string) => screens.filter((s) => s.featureIds?.includes(id)).length;
  return [
    ...first.map((f) => ({ ...f, suggested: false, screens: on(f.id) })),
    ...later.map((f) => ({ ...f, suggested: true, screens: on(f.id) })),
  ];
}

/** How many screens wait: those on which every feature waits. */
export const waitingScreens = (screens: readonly PlanScreen[], later: ReadonlySet<string>): number =>
  screens.filter((s) => s.featureIds?.length && s.featureIds.every((id) => later.has(id))).length;
