import type { PlanJourney } from "~/session/types";
import type { PlanIndex, ScreenEntry } from "../planIndex";

/** One step of a journey, as it is walked: its words, and the screen that is shown with them. */
export interface Step {
  /** From 1. */
  number: number;
  text: string;
  /** The step's own screen; for a step outside the app the one before it, or the next there is. */
  entry: ScreenEntry | undefined;
  /** It happens outside the app (an e-mail, a parcel, a person at the door). */
  outside: boolean;
}

export function stepsOf(journey: PlanJourney, index: PlanIndex): Step[] {
  const own = journey.steps.map((s) => index.screen(s.screenId ?? null));
  return journey.steps.map(({ text }, i) => ({
    number: i + 1,
    text,
    entry: own[i] ?? own.slice(0, i).findLast(Boolean) ?? own.find(Boolean),
    outside: !own[i],
  }));
}
