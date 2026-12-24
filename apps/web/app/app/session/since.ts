import { troubleOf } from "./trouble";
import type { StudioEvent } from "./types";
import { count } from "./wording";

/** What someone who was away wants to know, in the order it happened. Everything else is in its place. */
export function sinceLine(e: StudioEvent): string | null {
  switch (e.type) {
    case "questions.asked":
      return `${count(
        e.batch.groups.reduce((n, g) => n + g.cards.length, 0),
        "new question",
      )} for you`;
    case "brief.ready":
      return "Your Brief is written";
    case "research.finished":
      return e.result.changes.length > 0
        ? `Research is in, with ${count(e.result.changes.length, "suggestion")} for your app`
        : "Research is in";
    case "plan.releases.asked":
      return "The plan needs one choice from you: what can wait for a later version";
    case "plan.ready":
      return `Your plan is written: ${count(e.plan.screens.filter((x) => x.release === "first").length, "screen")}`;
    case "gate.opened":
      return "The screens are built. Have a look before the data is built";
    case "build.finished":
      return e.text;
    case "work.failed":
      return troubleOf(e).title;
    default:
      return null;
  }
}

export const isNotable = (e: StudioEvent): boolean => sinceLine(e) !== null;

/** "4 minutes", "2 hours", "3 days". */
export function awayText(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return count(minutes, "minute");
  const hours = Math.round(minutes / 60);
  return hours < 36 ? count(hours, "hour") : count(Math.round(hours / 24), "day");
}
