import type { Fact, ResearchIdea, ResearchResult, Topic } from "../types";
import { capital, type Json, number, object, rows, text, texts } from "./json";

/*
 * The research book (`research.book.v1`), what Research saves for a Brief with a complete package: one sheet for
 * each feature, journey and screen, and the finds (one sentence each, with its page) they rest on. Told here as
 * the topics, findings and result of the Research page. Pure (tests/unit/live-research-book.test.ts). All its
 * words come from the web or from models: they are text to show, never anything else.
 */

export const isBook = (saved: Json): boolean => text(saved.schema) === "research.book.v1";

const PARTS: [list: string, helps: string][] = [
  ["features", "Features"],
  ["journeys", "Journeys"],
  ["screens", "Screens"],
];
/** Finds that serve no sheet of the app. */
const GENERAL = "general";

export interface BookStory {
  topics: Topic[];
  facts: Fact[];
  result: ResearchResult;
  searches: number;
  pages: number;
}

export function bookStory(saved: Json, took: number): BookStory {
  const sheets = PARTS.flatMap(([list, helps]) =>
    rows(saved[list]).map((sheet) => ({ sheet, helps })),
  ).filter(({ sheet }) => text(sheet.number) && text(sheet.name));
  const facts = factsOf(saved, new Set(sheets.map(({ sheet }) => text(sheet.number))));
  const counts = object(saved.counts);
  return {
    topics: topicsOf(saved, sheets, facts),
    facts,
    result: {
      // no agent takes a yes or no to a suggestion yet, so they are there to read
      changes: [],
      ...ideasOf(saved, facts),
      conflicts: conflictsOf(sheets.map(({ sheet }) => sheet)),
      // the topics without a finding say what was not found
      gaps: [],
      seconds: took,
    },
    searches: number(counts.searches) ?? 0,
    pages: number(counts.pages) ?? 0,
  };
}

function factsOf(saved: Json, sheets: ReadonlySet<string>): Fact[] {
  const pages = new Map(rows(saved.sources).map((p) => [text(p.id), p]));
  return rows(saved.finds)
    .filter((f) => text(f.id) && text(f.fact))
    .map((f): Fact => {
      const page = object(pages.get(text(f.page)));
      const name = text(page.site).replace(/^www\./, "");
      const url = text(page.url);
      const published = text(page.published);
      return {
        id: text(f.id),
        topicId: texts(f.orders).find((n) => sheets.has(n)) ?? GENERAL,
        label: capital(text(f.fact)),
        ...(name ? { site: name } : {}),
        ...(/^https?:\/\//.test(url) ? { url } : {}),
        ...(published ? { published } : {}),
        // code found the quote on one stored page; how many others say it too is not counted
        evidence: "one",
        state: "checked",
      };
    });
}

function topicsOf(saved: Json, sheets: { sheet: Json; helps: string }[], facts: Fact[]): Topic[] {
  const question = new Map(rows(saved.finds).map((f) => [text(f.id), text(f.question)]));
  const answered = (mine: Fact[]) =>
    // the first reading of an app answers no question of its own, so a sheet with finds has at least one
    Math.max(1, new Set(mine.flatMap((f) => question.get(f.id) || [])).size);
  const topics = sheets.flatMap(({ sheet, helps }): Topic[] => {
    const id = text(sheet.number);
    const mine = facts.filter((f) => f.topicId === id);
    const missing = texts(sheet.not_found).length;
    if (mine.length === 0 && missing === 0) return [];
    const filled = mine.length > 0 ? answered(mine) : 0;
    const state = filled === 0 ? "not_found" : missing > 0 ? "partly" : "covered";
    return [{ id, label: capital(text(sheet.name)), helps, state, filled, needed: filled + missing }];
  });
  const rest = facts.filter((f) => f.topicId === GENERAL);
  if (rest.length === 0) return topics;
  const filled = answered(rest);
  return [...topics, { id: GENERAL, label: "Apps like yours", state: "covered", filled, needed: filled }];
}

/** What similar apps have and the Brief does not name. */
function ideasOf(saved: Json, facts: Fact[]): { ideas?: ResearchIdea[] } {
  const known = new Set(facts.map((f) => f.id));
  const ideas = rows(saved.offers).flatMap((o): ResearchIdea[] => {
    const factIds = texts(object(o.why).finds).filter((id) => known.has(id));
    const name = text(o.name);
    if (!text(o.id) || !name || factIds.length === 0) return [];
    const of = number(o.of) ?? 0;
    const seen = of > 0 ? `${texts(o.seen_in).length} of ${of} apps` : "";
    return [{ id: text(o.id), kind: "feature", text: capital(name), factIds, ...(seen ? { seen } : {}) }];
  });
  return ideas.length > 0 ? { ideas } : {};
}

/** A find that speaks against what the person asked for; the Brief wins. */
function conflictsOf(sheets: Json[]): ResearchResult["conflicts"] {
  const lines = sheets.flatMap((s) => rows(s.against_user).flatMap((l) => text(l.text) || []));
  return [...new Set(lines)].map((line, i) => ({ id: `conflict-${i + 1}`, text: line }));
}
