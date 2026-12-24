import { cardsOf } from "./answers";
import { pickedLook } from "./model";
import { openBatch, type Turn, turnOf } from "./reducer";
import { troubleLine } from "./trouble";
import type { Look, ProjectState, SizeId, Step } from "./types";
import { count, WORK_TEXT } from "./wording";

/** What a list, the homepage and the tab's title say about a project without opening it. */
export interface ProjectSummary {
  step: Step;
  turn: Turn;
  /** One line: what waits for the person, or what is happening ("Your Brief is waiting for you"). */
  line: string;
  size: SizeId | null;
  /** The size is never asked for (live projects). */
  noSize?: true;
  /** Its screens, once they are known: all of them in the Brief, those of the first version once there is a plan. */
  screens: number | null;
  /** The plan leaves this many screens for a later version. */
  later?: number;
  /** Our side could not finish something; the project says what to do. */
  failed?: true;
  /** How its app is drawn: the look the person picked, and while the questions run, the part that is decided. */
  look?: Look;
  screen?: string;
  reveal?: number;
  /** What the plan holds: apps for a phone, and pages for a desk. */
  phones?: number;
  webs?: number;
}

/** One line about where a project stands. The page, the list and notifications all say the same. */
export function statusLine(s: ProjectState): string {
  if (s.failure) return troubleLine(s.failure);
  const work = s.work;
  if (work?.stopped) return `Stopped: ${lowerFirst(WORK_TEXT[work.kind])}`;
  if (work) {
    if (work.kind === "researching" && s.research) {
      const { topicsDone, topicsTotal } = s.research.counts;
      return `Checking the web: ${topicsDone} of ${count(topicsTotal, "topic")} done`;
    }
    if (work.kind === "planning" && s.plan?.outline) {
      const first = s.plan.outline.screens.filter((x) => x.release === "first").length;
      return `Planning: ${s.plan.written.length} of ${count(first, "screen")} written`;
    }
    if (work.kind === "building" && s.build) {
      const tasks = s.build.tasks.filter((t) => t.engine === s.build?.engine);
      const done = tasks.filter((t) => t.state === "done").length;
      return `Building: ${done} of ${count(tasks.length, "part")} done`;
    }
    return WORK_TEXT[work.kind];
  }
  if (!s.size && !s.noSize) return "Choose how big your app is";
  const batch = openBatch(s);
  if (batch) {
    const n = cardsOf(batch).length;
    return n === 1 ? "One question is waiting for you" : `${n} questions are waiting for you`;
  }
  if (s.build?.finished) return "Finished";
  if (s.build?.look) return "Your app's look is waiting for you";
  if (s.approvals.plan) return s.build ? "Building your app" : "Plan approved and saved";
  if (s.plan?.releases && !s.plan.releases.chosen) return "Choose what waits for a later version";
  if ((s.plan?.doc?.book?.looks.length ?? 0) > 1) return "Choose how your app looks";
  if (s.plan?.doc) return "Your plan is waiting for you";
  if (s.research?.result) {
    const open = s.research.result.changes.filter((c) => !c.decision).length;
    return open > 0
      ? `Research is in: ${count(open, "choice")} for you`
      : "Research is in. Your plan is next";
  }
  if (s.brief) return "Your Brief is waiting for you";
  return "Getting ready";
}

/**
 * Things on a step that wait for the person's yes or no, behind the narrow layout's button to the
 * conversation. The Brief and the research have their own place for them, right above that button.
 */
export function waitingOn(s: ProjectState, step: Step): number {
  if (step === "plan") {
    if (s.plan?.releases && !s.plan.releases.chosen) return 1;
    return s.approvals.plan ? 0 : (s.plan?.doc?.confirm.length ?? 0);
  }
  return 0;
}

export function summarize(s: ProjectState): ProjectSummary {
  const plan = s.plan?.doc ?? s.plan?.outline;
  const webs = plan?.apps.filter((a) => a.kind === "web").length ?? 0;
  const first = plan?.screens.filter((x) => x.release === "first").length;
  const later = plan && first !== undefined ? plan.screens.length - first : 0;
  const look = pickedLook(s);
  return {
    step: s.step,
    turn: turnOf(s),
    line: statusLine(s),
    size: s.size,
    ...(s.noSize ? { noSize: true as const } : {}),
    screens: first ?? s.brief?.counts.screens ?? null,
    ...(later > 0 ? { later } : {}),
    ...(s.failure ? { failed: true } : {}),
    ...(look ? { look } : {}),
    ...(s.step === "questions" && s.sketch ? { screen: s.sketch.screenId, reveal: s.sketch.reveal } : {}),
    ...(plan ? { phones: plan.apps.length - webs, webs } : {}),
  };
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
