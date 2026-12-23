import type {
  Evidence,
  Fact,
  ProjectState,
  ResearchChange,
  ResearchIdea,
  ResearchState,
  Topic,
  TopicState,
} from "~/session/types";
import { count } from "~/session/wording";

/**
 * What the research page shows, worked out from the project's state. Pure, so it is easy to test
 * (tests/unit/research.test.ts).
 */
export interface TopicFindings {
  topic: Topic;
  facts: Fact[];
}

/** Why there is no topic yet: they are being chosen, nothing has begun, or the plan was written without. */
export function beforeTopics(
  s: Pick<ProjectState, "work" | "failure" | "plan">,
): "choosing" | "not_begun" | "left_out" {
  if (s.plan || s.work?.kind === "planning" || s.failure?.work === "planning") return "left_out";
  return s.work?.kind === "researching" && !s.work.stopped ? "choosing" : "not_begun";
}

/** The topics as they stand. After a stop or a problem nothing is being checked, whatever was said last. */
export function topicsNow(topics: readonly Topic[], working: boolean): readonly Topic[] {
  if (working || !topics.some((t) => t.state === "checking")) return topics;
  return topics.map((t) => (t.state === "checking" ? { ...t, state: "waiting" } : t));
}

/** Every topic with its findings so far. What did not hold up is not a finding. */
export function byTopic({
  topics,
  facts,
}: {
  topics: readonly Topic[];
  facts: readonly Fact[];
}): TopicFindings[] {
  const of = new Map<string, Fact[]>();
  for (const f of facts) {
    if (f.state === "set_aside") continue;
    const list = of.get(f.topicId);
    if (list) list.push(f);
    else of.set(f.topicId, [f]);
  }
  return topics.map((topic) => ({ topic, facts: of.get(topic.id) ?? [] }));
}

/** Nothing about this topic changed, so its cell stays as it is while the others move. */
export const sameFindings = (a: TopicFindings, b: TopicFindings): boolean =>
  a.topic === b.topic && a.facts.length === b.facts.length && a.facts.every((f, i) => f === b.facts[i]);

export interface Report {
  /** Topics with something to read, in the order they were checked. */
  read: TopicFindings[];
  /** Answered, without a finding that made it onto this page. */
  also: Topic[];
  /** We looked and found nothing we could rely on. */
  nothing: Topic[];
  /** Not looked at, or not to the end, because it was stopped. */
  dropped: Topic[];
  /** Findings that did not hold up when we checked them. */
  setAside: number;
  /** How many findings are on this page. */
  shown: number;
}

export function reportOf(r: Pick<ResearchState, "topics" | "facts" | "result" | "status">): Report {
  const named = behindSome(r.result);
  const all = byTopic({ topics: r.topics, facts: r.facts.filter((f) => f.state === "checked") });
  const read = all
    .filter((t) => t.facts.length > 0)
    // what changes the app comes first, so it is never behind "Show more"
    .map((t) => ({
      ...t,
      facts: [...t.facts.filter((f) => named.has(f.id)), ...t.facts.filter((f) => !named.has(f.id))],
    }));
  const without = (state: TopicState) =>
    all.filter((t) => t.facts.length === 0 && t.topic.state === state).map((t) => t.topic);
  const stopped = r.status === "partial";
  return {
    read,
    also: [...without("covered"), ...(stopped ? [] : without("partly"))],
    nothing: without("not_found"),
    dropped: [...(stopped ? without("partly") : []), ...without("dropped")],
    setAside: r.facts.filter((f) => f.state === "set_aside").length,
    shown: read.reduce((n, t) => n + t.facts.length, 0),
  };
}

/** The sentence under the heading: what is going on, or how much of what we found is on the page. */
export function leadOf(r: ResearchState, working = true): string {
  const topics = count(r.topics.length, "topic");
  if (r.status === "running")
    return working
      ? `We are checking ${topics} on the web, so your plan rests on what really works.`
      : `We were checking ${topics} on the web. What we have found so far is kept.`;
  const { shown, also } = reportOf(r);
  if (shown + also.length === 0)
    return r.status === "partial"
      ? "You stopped before we had found anything we can rely on."
      : "We looked, and found nothing we can rely on.";
  const start =
    r.status === "partial"
      ? "You stopped early. What we had found by then is kept."
      : "What the web says about apps like yours.";
  if (shown === 0) return start;
  if (shown >= r.counts.facts) return `${start} Everything we found is below.`;
  return `${start} The ${shown === 1 ? "one fact that matters" : `${shown} facts that matter`} most for your app ${shown === 1 ? "is" : "are"} below.`;
}

/** A suggestion as a finding refers to it: by its number in the list. */
export interface NumberedChange {
  id: string;
  n: number;
  text: string;
}

/** For each finding, the suggestions it stands behind. */
export function changesBehind(changes: readonly ResearchChange[]): Map<string, NumberedChange[]> {
  const of = new Map<string, NumberedChange[]>();
  changes.forEach((c, i) => {
    for (const id of new Set(c.factIds))
      of.set(id, [...(of.get(id) ?? []), { id: c.id, n: i + 1, text: c.text }]);
  });
  return of;
}

const NOTHING: readonly ResearchIdea[] = [];
/** What stands on the left: things to decide, or else things to read. */
export const listedIn = (result: ResearchState["result"]): readonly (ResearchChange | ResearchIdea)[] =>
  result?.changes.length ? result.changes : (result?.ideas ?? NOTHING);

/** The findings something on the left rests on: they are always on the page, so one can go there. */
export const behindSome = (result: ResearchState["result"]): ReadonlySet<string> =>
  new Set(listedIn(result).flatMap((c) => c.factIds));

/** How full a topic's piece of the strip is, from 0 to 1. */
export function answered(t: Topic): number {
  if (t.state === "covered") return 1;
  if (t.state === "not_found" || t.state === "dropped" || t.needed <= 0) return 0;
  return Math.min(1, t.filled / t.needed);
}

const ORDER: readonly TopicState[] = ["covered", "partly", "not_found", "dropped", "checking", "waiting"];

/** How many topics are in which state; states without a topic are left out. */
export const tally = (topics: readonly Topic[]): { state: TopicState; topics: number }[] =>
  ORDER.map((state) => ({ state, topics: topics.filter((t) => t.state === state).length })).filter(
    (x) => x.topics > 0,
  );

/** How well a finding is supported, as one to three bars. The words next to them say why. */
export const STRENGTH: Record<Evidence, 1 | 2 | 3> = { official: 3, several: 3, one: 2, unchecked: 1 };

/** The name of a website, or null when the words are not an address ("4 of 6 sources agree"). */
export function siteName(site: string | undefined): string | null {
  const name = site?.trim().replace(/^www\./i, "") ?? "";
  return /^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+$/u.test(name) ? name : null;
}

/** The sites behind something on the left, each once, three at most. */
export const sitesOf = (facts: readonly Fact[]): string[] =>
  [...new Set(facts.flatMap((f) => (siteName(f.site) ? [f.site ?? ""] : [])))].slice(0, 3);

/** The same site always gets the same look, out of `looks`. */
export function lookOf(name: string, looks: number): number {
  let hash = 0;
  for (const c of name) hash = (hash * 31 + (c.codePointAt(0) ?? 0)) >>> 0;
  return hash % looks;
}

const OLD_AFTER_MONTHS = 24;

/** The year of a page that was already old when we read it. A date without a month gets the benefit. */
export function oldYear(published: string | undefined, readAt: number): string | null {
  const [, year, month] = /^(\d{4})(?:-(\d{2}))?/.exec(published ?? "") ?? [];
  if (!year) return null;
  const read = new Date(readAt);
  const months =
    (read.getUTCFullYear() - Number(year)) * 12 + read.getUTCMonth() - (month ? Number(month) - 1 : 11);
  return months > OLD_AFTER_MONTHS ? year : null;
}

/** What happens to a suggestion: what the person decided, or else what we suggest. */
export const outcomeOf = (c: ResearchChange): "add" | "leave" => c.decision ?? c.suggested;
