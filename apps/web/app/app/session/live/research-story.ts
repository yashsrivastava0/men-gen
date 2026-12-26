import type { Evidence, Fact, ResearchCounts, ResearchIdea, ResearchResult, Topic } from "../types";
import { spanText, USUAL } from "../wording";
import type { LiveEvent } from "./agent";
import { capital, type Json, number, object, rows, text, texts, time } from "./json";
import { bookStory, isBook } from "./research-book";

/*
 * What happens while Research works (GET /research/runs/{run}/events) and what it found (/result), told as
 * the events of the project. Pure (tests/unit/live-research-story.test.ts). Pages, facts and names come from
 * the web: they are text to show, never anything else.
 */

export interface ResearchEvent {
  seq: number;
  type: string;
  at: number;
  topic: string;
  detail: Json;
  counters: Json;
}

export function researchEvent(sent: unknown, seq: number): ResearchEvent {
  const e = object(sent);
  return {
    seq,
    type: text(e.type),
    at: time(e.ts),
    topic: text(e.target_id),
    detail: object(e.detail),
    counters: object(e.counters),
  };
}

export const isLast = (e: ResearchEvent): boolean =>
  e.type === "run.finished" || e.type === "run.skipped" || e.type === "run.failed";

/** What Research saved is read when it is done, not before. */
export const needsResult = (e: ResearchEvent): boolean =>
  e.type === "run.finished" || e.type === "run.skipped";

/** What a topic helps to decide, by the kind of work Research calls it. */
const HELPS: Record<string, string> = {
  features: "Features",
  structure: "Screens",
  screens: "Screens",
  flows: "Journeys",
  data: "Rules and data",
  services: "Services",
  design: "The look",
  local: "Your region",
  platform: "Phone rules",
  trust: "Trust",
};

const EVIDENCE: Record<string, Evidence> = {
  official: "official",
  corroborated: "several",
  single_source: "one",
  unverified: "unchecked",
};

/** Ways a run can end where the same work, begun again, can succeed. */
const AGAIN = new Set(["interrupted", "stalled", "internal_error"]);

const site = (domain: unknown): { site?: string } => {
  const name = text(domain).replace(/^www\./, "");
  return name ? { site: name } : {};
};

export class ResearchStory {
  /** Only then is there something to stop. */
  running = false;
  private begun = false;
  private topics = new Map<string, Topic>();
  private counts = "";
  /** The person stopped it. Research ending early by itself is something else. */
  private stopped = false;
  /** The findings as they are on the board, by topic and name: the saved ones have other numbers. */
  private shown = new Map<string, string>();

  tell(e: ResearchEvent, result: unknown = null): LiveEvent[] {
    const { at, detail } = e;
    switch (e.type) {
      case "run.started":
        return this.begin(at);
      case "plan.ready":
        return this.planned(at, detail);
      case "target.started":
        return this.topic(at, e.topic, "checking", 0);
      case "target.covered":
        return this.topic(at, e.topic, "covered", number(detail.slots_filled) ?? 0);
      case "target.not_found": {
        const filled = number(detail.slots_filled) ?? 0;
        return this.topic(at, e.topic, filled > 0 ? "partly" : "not_found", filled);
      }
      case "target.cancelled":
        return this.topic(at, e.topic, "dropped", 0);

      case "query.issued":
        return this.now(e, "search", text(detail.query));
      case "page.reading":
      case "page.read":
        return this.now(e, "read", text(detail.title) || text(detail.domain));
      case "fact.found":
      case "fact.verified":
      case "fact.rejected":
        return this.fact(e);

      case "run.skipped":
        this.stopped = true;
        return this.finished(at, e, result);
      case "run.finished":
        return this.finished(at, e, result);
      case "run.failed":
        return this.failed(at, text(detail.code));
    }
    return this.counted(e);
  }

  /** Said once. Finding out what to look for takes a while, so the page does not wait for the topics. */
  begin(at: number): LiveEvent[] {
    if (this.begun) return [];
    this.begun = true;
    this.running = true;
    return [
      {
        at,
        type: "handover",
        handover: {
          to: "research",
          done: "Your Brief is approved and saved.",
          next: "Now I'm checking on the web how apps like yours really work, so your plan rests on that.",
          usual: `This usually takes ${spanText(USUAL.researching)}.`,
          meanwhile: ["Read the facts as they come in.", "You can close this page and come back."],
        },
      },
      { at, type: "work.started", work: "researching", usual: USUAL.researching, stoppable: true },
    ];
  }

  private planned(at: number, detail: Json): LiveEvent[] {
    const topics = rows(detail.targets)
      .filter((t) => text(t.id) && text(t.label))
      .map((t): Topic => {
        const helps = HELPS[text(t.job)];
        return {
          id: text(t.id),
          label: capital(text(t.label)),
          ...(helps ? { helps } : {}),
          state: "waiting",
          filled: 0,
          needed: number(t.slots_required) ?? 0,
        };
      });
    this.topics = new Map(topics.map((t) => [t.id, t]));
    return [...this.begin(at), { at, type: "research.planned", topics }];
  }

  private topic(at: number, id: string, state: Topic["state"], filled: number): LiveEvent[] {
    const topic = this.topics.get(id);
    if (!topic) return [];
    this.topics.set(id, { ...topic, state, filled });
    return [{ at, type: "research.topic", id, state, filled }];
  }

  private now(e: ResearchEvent, kind: "search" | "read", words: string): LiveEvent[] {
    if (!words) return this.counted(e);
    const activity = {
      kind,
      text: words,
      ...(kind === "read" ? site(e.detail.domain) : {}),
      ...(e.topic ? { topicId: e.topic } : {}),
    };
    return [{ at: e.at, type: "research.now", activity }, ...this.counted(e)];
  }

  private fact(e: ResearchEvent): LiveEvent[] {
    const { detail } = e;
    const id = text(detail.fact_id);
    const label = capital(text(detail.label));
    // one kind of rejection does not say which finding it means; that one is settled at the end
    if (!id || !label || !this.topics.has(e.topic)) return this.counted(e);
    const state = e.type === "fact.found" ? "checking" : e.type === "fact.verified" ? "checked" : "set_aside";
    if (state === "checked") this.shown.set(nameOf(e.topic, label), id);
    const fact: Fact = {
      id,
      topicId: e.topic,
      label,
      ...site(detail.domain),
      // it was found on this page; how many others say it too is known at the end
      evidence: text(detail.level) === "unchecked" || state !== "checked" ? "unchecked" : "one",
      state,
    };
    return [{ at: e.at, type: "research.fact", fact }, ...this.counted(e)];
  }

  /** The numbers under the board, when they changed. */
  private counted({ at, counters }: ResearchEvent): LiveEvent[] {
    const left = number(counters.eta_s);
    const counts: ResearchCounts = {
      searches: number(counters.searches_used) ?? 0,
      pages: number(counters.pages_read) ?? 0,
      facts: number(counters.facts_verified) ?? 0,
      topicsDone: number(counters.targets_done) ?? 0,
      topicsTotal: number(counters.targets_total) ?? 0,
      ...(left !== null && left > 0 ? { secondsLeft: left } : {}),
    };
    const now = JSON.stringify(counts);
    if (now === this.counts || counts.topicsTotal === 0) return [];
    this.counts = now;
    return [{ at, type: "research.counts", counts }];
  }

  private finished(at: number, e: ResearchEvent, sent: unknown): LiveEvent[] {
    // stopped before it knew what to look for: the page learns that there were no topics, and can go on
    const told = [...(this.topics.size > 0 ? this.begin(at) : this.planned(at, {})), ...this.counted(e)];
    this.running = false;
    const saved = object(sent);
    if (isBook(saved)) return [...told, ...this.book(at, saved, number(e.detail.elapsed_s) ?? 0)];
    const { facts, places } = factsOf(saved, this.topics, this.shown);
    const found = new Set(facts.map((f) => f.topicId));
    // ended early by itself: no topic is "not checked because you stopped"
    if (!this.stopped)
      for (const t of this.topics.values())
        if (t.state === "waiting" || t.state === "checking")
          told.push(...this.topic(at, t.id, found.has(t.id) ? "partly" : "not_found", t.filled));
    return [
      ...told,
      { at, type: "work.finished", work: "researching" },
      {
        at,
        type: "research.finished",
        result: resultOf(saved, places, number(e.detail.elapsed_s) ?? 0),
        partial: this.stopped,
        // without the saved file the page keeps what it has seen
        ...(facts.length > 0 ? { facts } : {}),
      },
    ];
  }

  /** A research book: its sheets take the place of the steps of the run, which the page showed while it ran. */
  private book(at: number, saved: Json, took: number): LiveEvent[] {
    const { topics, facts, result, searches, pages } = bookStory(saved, took);
    const done = topics.length;
    const counts = { searches, pages, facts: facts.length, topicsDone: done, topicsTotal: done };
    return [
      { at, type: "work.finished", work: "researching" },
      { at, type: "research.counts", counts },
      { at, type: "research.finished", result, partial: this.stopped, topics, facts },
    ];
  }

  private failed(at: number, sent: string): LiveEvent[] {
    const told = this.begin(at);
    this.running = false;
    // some of its codes are the names of errors in its code: "BudgetExceeded"
    const code = sent.replace(/(?<=[a-z])(?=[A-Z])/g, "_").toLowerCase() || "run_failed";
    return [
      ...told,
      {
        at,
        type: "work.failed",
        work: "researching",
        code,
        text: "The research could not be finished.",
        retry: AGAIN.has(code),
      },
    ];
  }
}

const nameOf = (topic: string, label: string) => `${topic} ${label.toLowerCase()}`;

/**
 * The saved findings, the best first. A finding that is on the board already keeps its place there, so
 * `places` says where each saved one went.
 */
function factsOf(saved: Json, topics: Map<string, Topic>, shown: Map<string, string>) {
  const taken = new Set<string>();
  const places = new Map<string, string>();
  const facts = rows(saved.items)
    .filter((i) => topics.has(text(i.target_id)) && text(i.label) && !texts(i.flags).includes("withdrawn"))
    .sort((a, b) => (number(a.rank) ?? 1e9) - (number(b.rank) ?? 1e9))
    .map((i): Fact => {
      const topicId = text(i.target_id);
      const label = capital(text(i.label));
      const before = shown.get(nameOf(topicId, label));
      // two saved findings can have one name
      const id = before && !taken.has(before) ? before : text(i.id);
      taken.add(id);
      places.set(text(i.id), id);
      const page = rows(i.sources)[0] ?? {};
      const url = text(page.url);
      const published = text(page.published_on);
      const claim = text(i.claim);
      return {
        id,
        topicId,
        label,
        ...(claim ? { claim: capital(claim) } : {}),
        ...site(page.domain),
        ...(/^https?:\/\//.test(url) ? { url } : {}),
        ...(published ? { published } : {}),
        evidence: EVIDENCE[text(i.evidence)] ?? "unchecked",
        state: "checked",
      };
    });
  return { facts, places };
}

function resultOf(saved: Json, places: Map<string, string>, took: number): ResearchResult {
  const ideas = ideasOf(saved, places);
  return {
    // no agent takes a yes or no to a suggestion yet, so they are there to read
    changes: [],
    ...(ideas.length > 0 ? { ideas } : {}),
    conflicts: conflictsOf(saved),
    gaps: gapsOf(saved),
    seconds: number(object(saved.budget).seconds) ?? took,
  };
}

const IDEAS: [list: string, kind: ResearchIdea["kind"]][] = [
  ["features", "feature"],
  ["screens", "screen"],
  ["fields", "field"],
  ["states", "state"],
  ["validations", "check"],
];
/** Research writes its labels in small letters only. */
const SHORT = /\b(ai|api|b2b|b2c|gps|id|otp|pdf|qr|sms|upi)\b/g;
/** Every screen of every app has these. */
const EVERYWHERE = new Set(["default", "empty", "error", "loading", "success"]);

/**
 * What similar apps have and the Brief does not name. What they keep and which states they know comes one
 * detail at a time ("order: payment id (None)"); the details of one thing belong in one line.
 */
function ideasOf(saved: Json, places: Map<string, string>): ResearchIdea[] {
  const lists = object(saved.suggestions);
  return IDEAS.flatMap(([list, kind]) => {
    const about = new Map<string, { details: Set<string>; factIds: Set<string>; seen: string }>();
    for (const s of rows(lists[list])) {
      // behind a detail stands its kind of value, which is for the build; Research writes "(None)" without one
      const label = text(s.label)
        .replace(kind === "field" ? /\s*\([^()]*\)$/ : /\s*\(None\)$/, "")
        .replace(SHORT, (word) => word.toUpperCase())
        .trim();
      const [, thing = label, detail = ""] =
        (kind === "field" || kind === "state" ? /^(.+?): (.+)$/.exec(label) : null) ?? [];
      const factIds = texts(s.item_ids).flatMap((id) => places.get(id) ?? []);
      if (!thing || factIds.length === 0 || EVERYWHERE.has(detail)) continue;
      const { seen_in, of } = object(s.prevalence);
      const seen = number(seen_in) && number(of) ? `${seen_in} of ${of} sources` : "";
      const idea = about.get(thing) ?? { details: new Set(), factIds: new Set(), seen };
      about.set(thing, idea);
      if (detail) idea.details.add(detail);
      for (const id of factIds) idea.factIds.add(id);
    }
    return [...about].map(([thing, { details, factIds, seen }], i): ResearchIdea => {
      const more = details.size - NAMED;
      const named = [...details].slice(0, more > 1 ? NAMED : details.size).join(", ");
      return {
        id: `${kind}-${i + 1}`,
        kind,
        text: `${capital(thing)}${named && `: ${named}`}${more > 1 ? ` and ${more} more` : ""}`,
        factIds: [...factIds],
        ...(seen ? { seen } : {}),
      };
    });
  });
}

/** Only where the web and the Brief disagree; that two websites differ is no question to the person. */
function conflictsOf(saved: Json): ResearchResult["conflicts"] {
  const lines = rows(saved.conflicts).flatMap((c) => {
    const [, subject = ""] = /^(.+) \(your Brief\)$/.exec(text(c.topic)) ?? [];
    const [, ours = "", theirs = ""] =
      /^Your Brief says (.+?) \(\w+\); the web says (.+?)\.(?: \w+ wins\.?)?$/.exec(text(c.note)) ?? [];
    return subject && ours && theirs
      ? [`${capital(subject)}: your Brief says ${ours}, the web says ${theirs}.`]
      : [];
  });
  return [...new Set(lines)].map((line, i) => ({ id: `conflict-${i + 1}`, text: line }));
}

/** Why there is no answer, for several topics at once. The other reasons are the person's own wish. */
const WHY: [reason: string, words: (topics: string) => string][] = [
  ["not_found", (t) => `Nothing we could rely on about ${t}.`],
  ["budget_stop", (t) => `Not finished, because the limit for this research was reached: ${t}.`],
  ["provider_down", (t) => `Not finished, because the web search did not answer: ${t}.`],
  ["not_run", (t) => `Smaller questions we did not look into: ${t}.`],
];
/** More names than this say no more than their number. */
const NAMED = 6;

function gapsOf(saved: Json): ResearchResult["gaps"] {
  const gaps = rows(saved.gaps);
  return WHY.flatMap(([reason, words]) => {
    const labels = [
      ...new Set(gaps.filter((g) => g.reason === reason && text(g.label)).map((g) => text(g.label))),
    ];
    if (labels.length === 0) return [];
    // one line for each that matters; the many small ones share a line
    if (reason === "not_found") return labels.map((l) => ({ id: `gap-${l}`, text: words(`“${l}”`) }));
    const more = labels.length - NAMED;
    const named = labels.slice(0, NAMED).map((l) => `“${l}”`);
    return [
      { id: `gap-${reason}`, text: words(`${named.join(", ")}${more > 0 ? ` and ${more} more` : ""}`) },
    ];
  });
}

/**
 * A page that opens late does not need every step on the way: of what is told again and again (the numbers,
 * what is read just now, a finding, a topic) only the last word counts. A long run has thousands.
 */
export function lastWords(events: readonly LiveEvent[]): LiveEvent[] {
  const about = (e: LiveEvent): string | null => {
    if (e.type === "research.fact") return `fact ${e.fact.id}`;
    if (e.type === "research.topic") return `topic ${e.id}`;
    return e.type === "research.now" || e.type === "research.counts" ? e.type : null;
  };
  const last = new Map(events.map((e, i) => [about(e), i]));
  return events.filter((e, i) => about(e) === null || last.get(about(e)) === i);
}
