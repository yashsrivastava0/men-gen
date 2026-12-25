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
  researching: {
    title: "The research stopped",
    safe: "Your Brief is saved, and so is anything found so far.",
  },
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
  too_dear: "It could cost more than what is left to spend, so it was not started.",
  not_found: "Mobigen does not have this project any more. It was deleted, or it was kept somewhere else.",
  interrupted: "Mobigen was started again in the middle of it.",
  stalled: "It went quiet and did not come back.",
  broken: "Something went wrong on our side.",
  plan_invalid: "Our own check found mistakes in the plan, so you do not get to see it like this.",
  run_failed: "This plan cannot be finished any more.",
  change_failed: "Something went wrong on our side while your choices were written in.",
  missing_need: "Something your app cannot do without is not decided yet.",
  research_mismatch: "The research belongs to another version of your Brief.",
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
  refused_estimate: "too_dear",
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

/** Here the agent's own text says more than ours: it names what is missing. */
const SAYS_MORE = ["missing_need"];

/** What the person can do about it, when it is more than the button says. */
const NEXT: Record<string, string> = {
  research_mismatch: "You can have the research done again, or have the plan written from the Brief alone.",
};

/** Trying again would end the same way in the same project, but not in a new one. */
const DEAD = ["run_failed", "plan_invalid", "interrupted", "stalled", "broken", "cancelled"];

export function troubleOf(failure: Failure): Trouble {
  const { title, safe } = WORK[failure.work];
  const kind = kindOf(failure.code);
  const told = failure.text.trim();
  const why = (SAYS_MORE.includes(kind) && told) || (own(WHY, kind) ?? told);
  const say = (...parts: string[]) => parts.filter(Boolean).join(" ");
  if (kind === "not_found")
    return {
      title: "This project is gone at Mobigen",
      text: say(why, "You can start again with the same idea."),
      way: "restart",
    };
  if (kind === "missing_need")
    return {
      title,
      text: say(
        why,
        "The screens written so far are shown. Trying again would stop at the same place.",
        "You can start again with the same idea and decide it there; this project stays as it is.",
      ),
      way: "restart",
    };
  const next = own(NEXT, kind) ?? "";
  if (failure.retry)
    return {
      title,
      text: say(why, safe, next, kind === "budget" ? "It can go on when the limit is raised." : ""),
      way: "retry",
    };
  if (DEAD.includes(kind))
    return {
      title,
      text: say(why, "You can start again with the same idea; this project stays as it is."),
      way: "restart",
    };
  // no button: a new project would stop at the same limit today
  const later = kind === "budget" ? "Once the limit is raised, start again with the same idea." : "";
  return { title, text: say(why, safe, next, later), way: null };
}

/**
 * Our agents do not know this project any more, and the page has nothing of it but the idea: then a page of
 * its own says so. When there is something to read, it stays, and the failure stands beside it.
 */
export const isGone = (s: ProjectState): boolean =>
  s.failure?.code === "not_found" && !s.understood && s.batches.length === 0 && !s.brief;

/** Codes that say our side was not reached at all. */
const NOT_REACHED = ["offline", "agent_down", "too_slow"];

/**
 * A command that was not taken: nothing was started, and nothing changed. `again`: sending the same once
 * more can work.
 */
export function refusalOf(code: string, text: string): { title: string; text: string; again: boolean } {
  const kind = kindOf(code);
  if (own(NEXT, kind))
    return { title: "That did not start", text: `${WHY[kind]} Nothing is lost. ${NEXT[kind]}`, again: false };
  const title = NOT_REACHED.includes(kind) ? "That did not reach us" : "That did not work";
  return { title, text, again: true };
}

/** The same in one line, for a list. */
export function troubleLine(failure: Failure): string {
  const { title, way } = troubleOf(failure);
  return way === "retry" ? `${title}. You can try again` : title;
}
