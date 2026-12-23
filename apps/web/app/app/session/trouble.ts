import type { ProjectState, WorkKind } from "./types";

/**
 * What a person reads when our side could not finish something: what happened to their work, what is safe
 * and what they can do now. Never the name of a code. The page, the list of projects and a notification
 * take their words from here.
 */
export interface Trouble {
  title: string;
  text: string;
  /**
   * What the one button does. "retry": the same work again. "restart": a new project from the same idea,
   * because this one cannot go on. Null: there is nothing to press.
   */
  way: "retry" | "restart" | null;
}

type Failure = NonNullable<ProjectState["failure"]>;

/** What did not happen, and what is there all the same. */
const WORK: Record<WorkKind, { title: string; safe: string }> = {
  reading_idea: { title: "Your idea is not read yet", safe: "Your idea is saved." },
  planning_questions: { title: "The next questions did not come", safe: "Your answers are saved." },
  writing_brief: { title: "Your Brief is not finished", safe: "Your answers are saved." },
  updating_brief: { title: "Your Brief did not change", safe: "It is as it was before." },
  researching: { title: "The research stopped", safe: "What was found so far is kept." },
  planning: { title: "Your plan is not finished", safe: "Your approved Brief is saved." },
  updating_plan: { title: "Your plan did not change", safe: "It is as it was before." },
  building: { title: "The build stopped", safe: "Your approved plan is saved." },
  replying: { title: "Your message has no answer yet", safe: "Your message is saved." },
};

/** Why, when we know it better than the text that came with the failure. */
const WHY: Record<string, string> = {
  offline: "The connection was lost.",
  agent_down: "Mobigen is not answering right now.",
  too_slow: "It took longer than it should.",
  too_many: "There was too much going on at once.",
  budget: "The spending limit is reached, so nothing more is started and nothing more is spent.",
  not_found: "Mobigen does not have this project any more. It was deleted, or it was kept somewhere else.",
  interrupted: "Mobigen was started again in the middle of it.",
  stalled: "It went quiet and did not come back.",
  broken: "Something went wrong on our side.",
  plan_invalid: "Our own check found mistakes in the plan, so you do not get to see it like this.",
  run_failed: "This plan cannot be finished any more.",
  missing_need:
    "Everything in your Brief waits for a later version, so there is nothing to plan for the first one.",
  not_approved: "It needs an approved Brief, and the approval did not arrive.",
  changed: "This project was changed somewhere else in the meantime.",
  no_search: "Mobigen cannot search the web on this computer.",
  still_running: "The research of this project is still going on.",
  cancelled: "It was cancelled before it was finished.",
};

/** The agents have names of their own for the same thing. */
const SAME: Record<string, keyof typeof WHY> = {
  budget_exceeded: "budget",
  budget_blocked: "budget",
  budget_cap: "budget",
  budget_tripwire: "budget",
  budget_stop: "budget",
  no_credit: "budget",
  refused_estimate: "budget",
  rate_limit: "too_many",
  rate_limited: "too_many",
  too_many_streams: "too_many",
  turn_failed: "broken",
  internal_error: "broken",
  crash: "broken",
  conflict: "changed",
  not_ready: "no_search",
  run_active: "still_running",
};

const own = (table: Record<string, string>, key: string): string | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined;

const kindOf = (code: string): string => own(SAME, code) ?? code;

/** Trying again would end the same way in the same project, but not in a new one. */
const DEAD = ["run_failed", "plan_invalid", "interrupted", "stalled", "broken", "cancelled"];

export function troubleOf(failure: Failure): Trouble {
  const { title, safe } = WORK[failure.work];
  const kind = kindOf(failure.code);
  const why = own(WHY, kind) ?? failure.text.trim();
  const say = (...parts: string[]) => parts.filter(Boolean).join(" ");
  if (kind === "not_found")
    return {
      title: "This project is gone at Mobigen",
      text: say(why, "You can start again with the same idea."),
      way: "restart",
    };
  if (failure.retry)
    return {
      title,
      text: say(why, safe, kind === "budget" ? "It can go on when the limit is raised." : ""),
      way: "retry",
    };
  if (DEAD.includes(kind))
    return {
      title,
      text: say(why, "You can start again with the same idea; this project stays as it is."),
      way: "restart",
    };
  return { title, text: say(why, safe), way: null };
}

/** The same in one line, for a list. */
export function troubleLine(failure: Failure): string {
  const { title, way } = troubleOf(failure);
  return way === "retry" ? `${title}. You can try again` : title;
}
