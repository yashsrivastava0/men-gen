import { cardsOf, ownWords, pickedIds } from "~/session/answers";
import type {
  Assumption,
  BriefDoc,
  BriefRow,
  BriefScreen,
  BriefSection,
  DocVersion,
  PlanArea,
  ProjectState,
  Source,
} from "~/session/types";
import { count } from "~/session/wording";

/** What the Brief's page works out from the document. No React here; tests/unit/brief.test.ts. */

/** How big the app is, in words. What nobody has counted yet is left out. */
export const briefNumbers = ({ counts }: BriefDoc): string[] =>
  [
    counts.screens > 0 && count(counts.screens, "screen"),
    counts.areas > 0 && count(counts.areas, "area"),
    counts.roles > 0 && count(counts.roles, "kind of user", "kinds of users"),
    counts.journeys > 0 && count(counts.journeys, "journey"),
  ].filter((n) => n !== false);

/**
 * What nearly every line of a section is marked with ("First version"): said once above them, so that only
 * the exceptions carry a mark of their own.
 */
export function sharedTag(rows: readonly BriefRow[]): string | null {
  const of = (tag?: string) => rows.filter((r) => r.tag === tag).length;
  const most = rows.map((r) => r.tag).find((tag) => tag && of(tag) > 2 && of(tag) * 2 >= rows.length);
  return most && of(undefined) < 2 ? most : null;
}

/** A value as its lines: a list stays a list, also after someone edited it as text. */
export const linesOf = (value: string | readonly string[]): string[] =>
  (typeof value === "string" ? value.split("\n") : value).map((v) => v.trim()).filter(Boolean);

/** Whether a line of the Brief says the sentence about the app already, so the head does not repeat it. */
export function saysOneLine({ oneLine, sections }: BriefDoc): boolean {
  const same = (text: string) =>
    text
      .trim()
      .replace(/[.!]+$/, "")
      .toLowerCase();
  return sections.some((s) => s.rows.some((r) => same(linesOf(r.value).join(" ")) === same(oneLine)));
}

/** The questions left to us come back as assumptions ("answer-pay"), next to the line they fill in. */
const answerId = (cardId: string) => `answer-${cardId}`;

export interface ShownBrief {
  sections: BriefSection[];
  /** What we assumed and no other line says. */
  assumed: Assumption[];
}

/**
 * The document as it is read: sections, then what we assumed. An assumption that only repeats a line is
 * shown once, on that line; the person's own version of it wins there too.
 */
export function shownBrief(brief: BriefDoc): ShownBrief {
  const byId = new Map(brief.assumptions.map((a) => [a.id, a]));
  const said = new Set<string>();
  const rowNow = (row: BriefRow): BriefRow => {
    const a = byId.get(row.assumptionId ?? (row.cardId ? answerId(row.cardId) : ""));
    if (!a) return row;
    said.add(a.id);
    return a.decision === "change" && a.value ? { ...row, value: a.value, source: "you" } : row;
  };
  const sections = brief.sections.map((s) => ({ ...s, rows: s.rows.map(rowNow) }));
  return { sections, assumed: brief.assumptions.filter((a) => !said.has(a.id)) };
}

export const sourceOf = (a: Assumption): Source => (a.decision === "change" && a.value ? "you" : "assumed");

/** What we decided for them comes last: the person's own words first. */
const SOURCE_ORDER: readonly Source[] = ["you", "file", "researched", "suggested", "typical", "assumed"];

/** How many lines came from where. */
export function countSources({ sections, assumed }: ShownBrief): { source: Source; lines: number }[] {
  const said = sections.flatMap((s) => s.rows.filter((r) => !r.missing).map((r) => r.source));
  const all = [...said, ...assumed.map(sourceOf)];
  return SOURCE_ORDER.map((source) => ({ source, lines: all.filter((x) => x === source).length })).filter(
    (c) => c.lines > 0,
  );
}

/** Only the lines that came from there. */
export function onlyFrom(shown: ShownBrief, source: Source | null): ShownBrief {
  if (!source) return shown;
  return {
    sections: shown.sections
      .map((s) => ({ ...s, rows: s.rows.filter((r) => r.source === source && !r.missing) }))
      .filter((s) => s.rows.length > 0),
    assumed: shown.assumed.filter((a) => sourceOf(a) === source),
  };
}

// ---- please check ------------------------------------------------------------------------------------

export interface Checks {
  /** The ones that change the app if they are wrong, asked one by one. */
  important: Assumption[];
  small: Assumption[];
  /** Important ones the person has looked at. */
  done: number;
  /** Everything without a yes or no; it stays as it is. */
  left: number;
}

export function checksOf(brief: BriefDoc): Checks {
  const important = brief.assumptions.filter((a) => a.important);
  return {
    important,
    small: brief.assumptions.filter((a) => !a.important),
    done: important.filter((a) => a.decision).length,
    left: brief.assumptions.filter((a) => !a.decision).length,
  };
}

// ---- while it is written -------------------------------------------------------------------------------

/** Something the person told us, before the Brief says it. */
export interface DraftLine {
  /** The same name the finished line has (`lineKey`), so it can travel there. */
  key: string;
  label: string;
  lines: string[];
  source: Source;
}

/** A finished line takes over from the answer, or from the understood line, it was written from. */
export const lineKey = (row: BriefRow): string =>
  row.cardId ? `card:${row.cardId}` : row.understoodId ? `idea:${row.understoodId}` : `row:${row.id}`;

/**
 * What they told us so far, in the order they said it: first what the idea said, then every answer in
 * their own words. Skipped questions are left out.
 */
export function draftLines(
  s: Pick<ProjectState, "understood" | "answers" | "batches" | "soFar">,
): DraftLine[] {
  const understood = s.understood?.items ?? [];
  const more = s.soFar.filter((r) => !r.cardId && !understood.some((i) => i.id === r.id));
  const idea = [...understood, ...more].map(
    (i): DraftLine => ({ key: `idea:${i.id}`, label: i.label, lines: linesOf(i.value), source: i.source }),
  );
  const answers = s.batches.flatMap((batch) =>
    batch.groups.flatMap((group) =>
      cardsOf({ ...batch, groups: [group] }).flatMap((card): DraftLine[] => {
        const record = s.answers[card.id];
        if (!record || record.answer.kind === "skip") return [];
        const picks = pickedIds(card, record.answer).map(
          (id) => card.options.find((o) => o.id === id)?.label ?? id,
        );
        const own = ownWords(record.answer).trim();
        const lines = picks.length > 0 ? [...picks, ...(own ? [own] : [])] : linesOf(record.text);
        const label = s.soFar.find((r) => r.cardId === card.id)?.label ?? group.title;
        return [{ key: `card:${card.id}`, label, lines, source: record.assumed ? "assumed" : "you" }];
      }),
    ),
  );
  // an answer to the same thing ("Where") takes the place of what the idea said about it
  return [...idea.filter((i) => !answers.some((a) => a.label === i.label)), ...answers];
}

// ---- versions ------------------------------------------------------------------------------------------

export const briefVersions = (versions: readonly DocVersion[]): DocVersion[] =>
  versions.filter((v) => v.doc === "brief");

const isUndo = (v: DocVersion) => /^undone\b/i.test(v.summary);

/** Whether the last change put an older one back. */
export const wasUndone = (versions: readonly DocVersion[]): boolean => {
  const last = briefVersions(versions).at(-1);
  return last !== undefined && isUndo(last);
};

/** Whether there is a change left to take back: every undo takes one off the pile. */
export function canUndo(versions: readonly DocVersion[]): boolean {
  let pile = 0;
  for (const v of briefVersions(versions).slice(1)) pile = Math.max(0, pile + (isUndo(v) ? -1 : 1));
  return pile > 0;
}

/** A line that says something else than in the version before. */
export interface ChangedLine {
  /** Of the row or the assumption. */
  id: string;
  /** What the line is about; for something we had assumed, what they said instead. */
  text: string;
  was?: string;
}

/** What is different between two versions of the Brief, as it is read: its lines, and what we had assumed. */
export function changedLines(now: BriefDoc, before: BriefDoc): ChangedLine[] {
  const words = (r: BriefRow) => linesOf(r.value).join(", ");
  const old = shownBrief(before);
  const rows = new Map(old.sections.flatMap((s) => s.rows.map((r) => [r.id, words(r)] as const)));
  const values = new Map(before.assumptions.map((a) => [a.id, a.value]));
  const { sections, assumed } = shownBrief(now);
  return [
    ...sections.flatMap((s) =>
      s.rows.flatMap((r): ChangedLine[] => {
        const was = rows.get(r.id);
        return was === words(r) ? [] : [{ id: r.id, text: r.label, ...(was ? { was } : {}) }];
      }),
    ),
    ...assumed.flatMap((a): ChangedLine[] => {
      const was = values.get(a.id);
      return a.value && a.value !== was ? [{ id: a.id, text: a.value, was: was ?? a.text }] : [];
    }),
  ];
}

export interface BriefVersion {
  version: number;
  at: number;
  summary: string;
  /** Empty when nobody told us what that version said. */
  lines: ChangedLine[];
}

/** Every version of the Brief, oldest first, with what it changed: read from the project's own events. */
export function briefHistory(versions: readonly DocVersion[]): BriefVersion[] {
  let last: BriefDoc | undefined;
  return briefVersions(versions).map(({ version, at, summary, brief }) => {
    const lines = brief && last ? changedLines(brief, last) : [];
    last = brief ?? last;
    return { version, at, summary, lines };
  });
}

// ---- the screens ---------------------------------------------------------------------------------------

export interface ScreenArea {
  id: string;
  /** Null when all we have is a code. */
  name: string | null;
  screens: BriefScreen[];
}

/** The screens in their areas, in the order of the Brief. The plan knows the areas' real names. */
export function screensByArea(
  screens: readonly BriefScreen[],
  areas: readonly PlanArea[] = [],
): ScreenArea[] {
  const known = new Map(areas.map((a) => [a.id, a.name]));
  const out = new Map<string, ScreenArea>();
  for (const screen of screens) {
    const id = screen.areaId;
    const area = out.get(id) ?? { id, name: known.get(id) ?? areaName(id), screens: [] };
    area.screens.push(screen);
    out.set(id, area);
  }
  return [...out.values()];
}

/** "class-packs" is "Class packs"; "area-07" or a code has no name a person would know. */
export function areaName(id: string): string | null {
  const words = id
    .replace(/^area[-_ ]+/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  if (!/^\p{L}[\p{L} ]{2,}$/u.test(words)) return null;
  return words.charAt(0).toUpperCase() + words.slice(1);
}
