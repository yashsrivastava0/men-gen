import type { Engine, Evidence, Gate, PlanPhase, SizeId, Source, Step, TopicState, WorkKind } from "./types";

/**
 * Every word the site says about its own progress, in one place. Rules (WEBSITE-V5.md, "Words"):
 * say what is happening to what; never a stage we cannot see; never "Working magic"; name the job, not
 * our internal agent; no promise about time beyond what real runs took.
 */

export const STEP_LABEL: Record<Step, string> = {
  questions: "Questions",
  brief: "Brief",
  research: "Research",
  plan: "Plan",
  build: "Build",
};

export const GATE_LABEL: Record<Gate, string> = { brief: "Brief", plan: "Plan", look: "Look" };
/** In a sentence: "Approve the Brief", "You approved the plan". */
export const GATE_NAME: Record<Gate, string> = { brief: "the Brief", plan: "the plan", look: "the look" };

export const SIZES: Record<
  SizeId,
  { label: string; screens: string; questions: string; about: number; for: string }
> = {
  small: {
    label: "Small",
    screens: "8 to 15 screens",
    questions: "About 7 questions",
    about: 7,
    for: "One kind of user, a few things to do",
  },
  medium: {
    label: "Medium",
    screens: "20 to 30 screens",
    questions: "About 12 questions",
    about: 12,
    for: "Customers and staff, several areas",
  },
  large: {
    label: "Large",
    screens: "40 screens or more",
    questions: "About 25 questions",
    about: 25,
    for: "Many roles, several apps, approvals",
  },
};

/** What is happening now. */
export const WORK_TEXT: Record<WorkKind, string> = {
  reading_idea: "Reading your idea",
  planning_questions: "Reading your answers",
  writing_brief: "Writing your Brief",
  updating_brief: "Updating your Brief",
  researching: "Checking how apps like yours work",
  planning: "Planning every screen",
  updating_plan: "Updating your plan",
  building: "Building your app",
  replying: "Reading your message",
};

/** How long it usually takes, in seconds, measured on real runs (research-2026-12-23/compass-agent.md). */
export const USUAL: Record<WorkKind, readonly [number, number]> = {
  reading_idea: [24, 64],
  planning_questions: [19, 77],
  writing_brief: [120, 200],
  updating_brief: [5, 20],
  researching: [300, 600],
  planning: [420, 2520],
  updating_plan: [10, 60],
  building: [600, 3600],
  replying: [3, 15],
};

export const PLAN_PHASE_TEXT: Record<PlanPhase, string> = {
  reading: "Reading your Brief and the research",
  outline: "Deciding the areas and screens",
  screens: "Writing each screen",
  rules: "Writing the rules and the data",
  checks: "Checking the plan for gaps",
};

export const ENGINE_LABEL: Record<Engine, string> = { app: "Screens", server: "Data", tests: "Tests" };

export const SOURCE_LABEL: Record<Source, string> = {
  you: "You said",
  file: "From your file",
  assumed: "We assumed",
  typical: "Usual choice",
  suggested: "Suggested",
  researched: "From research",
};

export const EVIDENCE_LABEL: Record<Evidence, string> = {
  official: "Official page",
  several: "Several sources",
  one: "One source",
  unchecked: "Not checked",
};

export const TOPIC_LABEL: Record<TopicState, string> = {
  waiting: "Next",
  checking: "Checking",
  covered: "Answered",
  partly: "Partly answered",
  not_found: "Nothing found",
  dropped: "Not checked",
};

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** "about 30 seconds", "25 to 65 seconds", "5 to 10 minutes". */
export function spanText([low, high]: readonly [number, number]): string {
  if (high < 90) {
    const a = Math.max(5, roundTo(low, 5));
    const b = Math.max(5, roundTo(high, 5));
    return a === b ? `about ${a} seconds` : `${a} to ${b} seconds`;
  }
  const a = Math.max(1, Math.round(low / 60));
  const b = Math.max(1, Math.round(high / 60));
  return a === b ? `about ${a} ${a === 1 ? "minute" : "minutes"}` : `${a} to ${b} minutes`;
}

/** 74 → "1:14". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 334 → "5 min 34 s", 41 → "41 s". */
export function lengthText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const rest = s % 60;
  return rest === 0 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 60)} min ${rest} s`;
}

/** "Question 3 of about 12"; without a number we can stand by, "Question 13". */
export const questionCount = (n: number, about: number | null): string =>
  about !== null && n <= about ? `Question ${n} of about ${about}` : `Question ${n}`;

export const count = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

/** What is open in a plan. The person decides about some of it; the rest are gaps in our own work. */
export function openPoints(items: readonly { ours?: boolean }[]): string {
  const n = items.length;
  if (items.some((i) => !i.ours))
    return n === 1 ? "1 thing needs your decision" : `${n} things need your decision`;
  return n === 1 ? "1 gap in the plan is still open" : `${n} gaps in the plan are still open`;
}
