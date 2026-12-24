import { useMemo, useState } from "react";
import type { PlanJourney } from "~/session/types";
import { type PlanNavigation, type PlanView, usePlanPlace } from "../address";
import { type Looked, useLooked } from "../areas/useLooked";
import { ALL, type Filter, litBy } from "../find/find";
import { type Step, stepsOf } from "../journeys/steps";
import type { PlanIndex } from "../planIndex";
import type { PlanNow } from "../usePlan";
import { viewsOf } from "./headline";
import type { Over } from "./OverSheet";

/** What of the plan is on the sheet: the same on a desk and on a phone, only laid out differently. */
export interface Shown {
  navigation: PlanNavigation;
  views: { id: PlanView; label: string }[];
  view: PlanView;
  /** The journey that is open in the journeys view. */
  journey: PlanJourney | undefined;
  steps: Step[];
  /** The screen, or the step of a journey, that is open over the view. */
  over: Over | null;
  filter: Filter;
  setFilter: (filter: Filter) => void;
  /** The screens the filter leaves; null when all are shown. */
  lit: ReadonlySet<string> | null;
  looked: Looked | null;
}

export function useShown({ doc }: PlanNow, index: PlanIndex, narrow: boolean): Shown {
  const navigation = usePlanPlace();
  const { place } = navigation;
  const [filter, setFilter] = useState(ALL);
  const looked = useLooked(index);
  const lit = useMemo(() => litBy(index, filter), [index, filter]);

  const views = useMemo(() => viewsOf(index, doc, narrow), [index, doc, narrow]);
  // a link to a view that this plan does not have, or that this window has no room for
  const view = views.some((v) => v.id === place.view) ? place.view : "map";
  const journey =
    view === "journeys"
      ? (index.journeys.find((j) => j.id === place.journey) ?? index.journeys[0])
      : undefined;
  const steps = useMemo(() => (journey ? stepsOf(journey, index) : []), [journey, index]);

  const screen = index.screen(place.screen);
  const at = place.step;
  const over = useMemo((): Over | null => {
    if (screen) return { screen };
    return journey && at && steps[at - 1] ? { journey, steps, at } : null;
  }, [screen, journey, steps, at]);

  return { navigation, views, view, journey, steps, over, filter, setFilter, lit, looked };
}
