import type { PlanScreen, PlanState } from "~/session/types";
import type { PlanIndex } from "../planIndex";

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
  /** The app all of them are in, when the plan has several. */
  app?: string;
}

/** Everything there is to decide about, in the order the plan names it. */
export function featuresOf({ first, later }: Releases, index: PlanIndex): Feature[] {
  const on = (id: string) => {
    const entries = index.screens.filter((s) => s.screen.featureIds?.includes(id));
    const app = entries[0]?.app;
    const one = index.apps.length > 1 && app && entries.every((e) => e.app === app);
    return { screens: entries.length, ...(one ? { app: app.name } : {}) };
  };
  return [
    ...first.map((f) => ({ ...f, suggested: false, ...on(f.id) })),
    ...later.map((f) => ({ ...f, suggested: true, ...on(f.id) })),
  ];
}

/** How many screens wait: those on which every feature waits. */
export const waitingScreens = (screens: readonly PlanScreen[], later: ReadonlySet<string>): number =>
  screens.filter((s) => s.featureIds?.length && s.featureIds.every((id) => later.has(id))).length;
