import type { Assumption, BriefDoc, BriefRow, BriefScreen, BriefSection, ScreenPattern } from "../types";
import { SCREEN_PATTERNS } from "../types";
import { isTopic, languages, plain, sourceFrom, topicLabel, topicPath } from "./compass-words";
import { type Json, object, rows, text, texts } from "./json";

/**
 * Compass's Brief as our document. Compass gives it twice: as data (`/brief`) and as a page with labels in
 * plain words (`/brief/view`); the page is what a person reads, the data says what a line really is.
 * A pure function; tests/unit/live-compass-brief.test.ts works on answers of the real Compass.
 */

/** Said elsewhere on our page: the screens, "Please check", what comes next, the files. */
const ELSEWHERE = new Set(["structure", "assumed", "unknown", "lookup", "sources"]);
/** Many small facts, word for word: they start folded, one line for each subject. */
const DETAILS = "details";

const capitalized = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** The lines of a row of the page. */
function linesOf(row: Json): string[] {
  const value = object(row.value);
  const said = text(value.kind) === "text" ? [value.text] : texts(value.items);
  return said.map(plain).filter(Boolean);
}
const oneOrMany = (lines: string[]): string | string[] => (lines.length === 1 ? (lines[0] ?? "") : lines);

/** The record or value behind a path of Compass's Brief ("scope.FTR-001", "context.geo"). */
function behind(raw: Json, path: string): Json {
  const [part = "", ...rest] = path.split(".");
  const list = raw[part];
  if (Array.isArray(list)) return rows(list).find((r) => r.id === rest[0]) ?? {};
  return rest.reduce((at, name) => object(at[name]), object(list));
}

/** Their own sentence behind a line, when Compass kept it. */
function quoteIn(record: Json, source: BriefRow["source"]): string | undefined {
  const kinds = source === "you" ? /^user/ : source === "file" ? /^document/ : null;
  const from = rows(record.provenance).filter((p) => kinds?.test(text(p.type)) && text(p.quote));
  return text(from.at(-1)?.quote) || undefined;
}

const RELEASE: Record<string, string> = {
  later: "Later",
  out: "Left out",
  unsupported: "Not possible here",
  "needs-engineering": "Later",
};

/** A feature belongs to the first version, may come with it, or waits. */
function tagOf(feature: Json): string | undefined {
  const status = text(feature.scope_status);
  if (status && status !== "in") return RELEASE[status];
  if (feature.priority === "must") return "First version";
  return feature.priority === "later" ? "Later" : feature.priority === "nice" ? "Nice to have" : undefined;
}

function rowOf(row: Json, raw: Json): BriefRow {
  const id = text(row.id);
  const part = id.split(".")[0];
  const label = capitalized(plain(row.label));
  const lines = linesOf(row);
  const source = sourceFrom(...rows(row.badges).map((b) => b.kind));
  const record = behind(raw, id);
  const quote = quoteIn(record, source);
  const same = {
    source,
    editable: row.editable === true,
    ...(row.changed === true ? { changed: true } : {}),
  };
  // an app and a role are their names; what else is known about them stands under it
  if (part === "apps" || part === "roles")
    return {
      ...same,
      id: `${id}.${part === "apps" ? "name" : "name_in_user_words"}`,
      label: part === "apps" ? "App" : "Kind of user",
      value: label,
      ...(lines.length > 0 ? { note: lines.join(". ") } : {}),
    };
  if (part === "scope" && record.id) {
    const says = lines.join(" ");
    const more = says && says.toLowerCase() !== label.toLowerCase();
    const tag = tagOf(record);
    return {
      ...same,
      id: `${id}.${more ? "intent" : "name"}`,
      label: more ? label : "Feature",
      value: more ? says : label,
      ...(tag ? { tag } : {}),
    };
  }
  // what the person wrote stays as they wrote it; Compass's own lists are in small letters
  const said = id === topicPath("locales") ? lines.map(languages) : lines;
  const value = oneOrMany(source === "you" ? said : said.map(capitalized));
  return { ...same, id, label, value, ...(quote ? { quote } : {}) };
}

/** Facts with one subject each: a line for every subject, with the facts as its list. */
function detailRows(given: Json[]): BriefRow[] {
  const bySubject = new Map<string, BriefRow>();
  for (const row of given) {
    const label = capitalized(plain(row.group) || plain(row.label)).replaceAll(",", ", ");
    const known = bySubject.get(label);
    const lines = [...new Set([...(known ? [known.value].flat() : []), ...linesOf(row)])];
    bySubject.set(label, {
      id: `details.${label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}`,
      label,
      value: oneOrMany(lines),
      source: known?.source ?? sourceFrom(...rows(row.badges).map((b) => b.kind)),
      editable: false,
    });
  }
  return [...bySubject.values()];
}

// ---- what keeps it from being approved ---------------------------------------------------------------

/** Compass's own checks: is there enough for Research, for Spec, for the design? */
const PROBES = new Set(["research", "blueprint", "design"]);

interface Missing {
  /** Answers it cannot do without. */
  topics: string[];
  /** In plain words, for the page. */
  reasons: string[];
}

/**
 * What stands in the way of an approval. Approving takes over everything we assumed and the screens as
 * they are, so those are not in the way, whatever Compass counts there (docs/api/website-connection.md).
 */
function missingIn(view: Json): Missing {
  const topics: string[] = [];
  const reasons: string[] = [];
  const gaps = rows(object(view.header).readiness)
    .filter((r) => r.ready === false)
    .flatMap((r) => texts(r.gaps).map(plain));
  for (const said of texts(object(view.footer).blockers)) {
    // "Some required answers are still empty: context.geo, locales"
    const [, after = ""] = said.split(/:\s*(.*)/s);
    const items = after.split(/,\s*/);
    if (items.every(isTopic)) topics.push(...items);
    else if (items.every((i) => PROBES.has(i)))
      reasons.push(...(gaps.length > 0 ? gaps : ["Some parts are not detailed enough yet."]));
    // only a number of things: those that approving settles
    else if (after || !/\d/.test(said)) reasons.push(plain(said));
  }
  return { topics, reasons: [...new Set(reasons)] };
}

/** The section a missing answer belongs to. */
const HOME: Record<string, string> = {
  idea: "idea",
  context: "who",
  audience: "who",
  experience: "look",
  access: "access",
};
/** These are lists of things and cannot be filled in with a few words; the conversation can. */
const LISTS = new Set(["apps", "roles", "scope"]);

const waiting = (topic: string): BriefRow => ({
  id: topicPath(topic),
  label: topicLabel(topic) || "Something still missing",
  value: "",
  note: "Not said yet. The Brief needs this before you can approve it.",
  source: "assumed",
  editable: true,
  missing: true,
});

// ---- what we assumed -----------------------------------------------------------------------------------

/** Sentences Compass writes under every assumption; they say nothing about this one. */
const FILLER = /^(Changing this updates what|What we build for this part)/;

/** "How people sign in: phone otp", and for the features only their names: what each one does is in the Brief. */
function claimOf(a: Json, raw: Json): string {
  const claim = languages(plain(a.claim));
  if (a.slot_id === "scope.features") {
    const names = rows(raw.scope)
      .map((f) => plain(f.name))
      .filter((name) => name && claim.includes(name));
    if (names.length > 0) return `${topicLabel("scope.features")}: ${names.join(", ")}`;
  }
  return claim.replace(
    /^([^:?]+: )(\p{Ll}.*)$/su,
    (_, label: string, value: string) => label + capitalized(value),
  );
}

function assumptionOf(a: Json, raw: Json): Assumption {
  const claim = claimOf(a, raw);
  // "Decided for you: Who will use it? Members and teachers"
  const [, question, answer] = claim.match(/^Decided for you: (.+?\?)\s+(.+)$/s) ?? [];
  const effect = plain(a.what_changes);
  const decision = text(a.decision);
  return {
    id: text(a.id),
    text: answer ?? claim,
    why: question ? `You left this one to us: “${question}”` : plain(a.reason),
    ...(effect && !FILLER.test(effect) ? { effect } : {}),
    important: a.impact === "high",
    ...(decision === "accepted" ? { decision: "keep" } : {}),
    ...(decision === "changed" || decision === "rejected" ? { decision: "change" } : {}),
  };
}

// ---- the screens ---------------------------------------------------------------------------------------

const isPattern = (x: string): x is ScreenPattern => (SCREEN_PATTERNS as readonly string[]).includes(x);

/** An area is named by its id until the plan is there: "Orders & payments" is "orders-and-payments". */
export const areaId = (name: string, id: string): string => {
  const words = name
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^\p{L}]+/gu, " ")
    .trim();
  return words ? words.replaceAll(" ", "-") : id;
};

function screensOf(raw: Json): BriefScreen[] {
  const areas = new Map(rows(raw.modules).map((m) => [m.id, areaId(plain(m.name), text(m.id))]));
  return rows(raw.screens).map((x) => {
    const pattern = text(x.pattern);
    return {
      id: text(x.id),
      name: plain(x.name),
      purpose: plain(x.purpose),
      pattern: isPattern(pattern) ? pattern : "detail",
      areaId: areas.get(x.module) ?? "",
    };
  });
}

// ---- changing a line ------------------------------------------------------------------------------------

/** Kept as a list, also while they are still empty. */
const MANY = new Set([
  "audience.segments",
  "audience.traits",
  "audience.usage_context",
  "access.auth_methods",
  "experience.locales",
  "experience.tone_words",
  "context.success_measures",
]);

/** New words for a line, in the shape Compass keeps it in: a list stays a list. */
export function newValue(brief: unknown, path: string, words: string): string | string[] {
  const lines = words
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const { value } = behind(object(brief), path);
  if (!Array.isArray(value) && !MANY.has(path)) return lines.join(" ");
  // one line with commas in it is how people write a short list
  return lines.length > 1 ? lines : words.split(/[,;]/).flatMap((l) => l.trim() || []);
}

/** The name of the app, once somebody has said it. */
export const nameIn = (raw: unknown): string =>
  text(object(object(object(object(raw).experience).brand).name).value);

/** Null when it is not a Brief: a page is never drawn from half a document. */
export function briefDoc(brief: unknown, page: unknown, title: string): BriefDoc | null {
  const raw = object(brief);
  const view = object(page);
  const header = object(view.header);
  const hash = text(view.brief_hash);
  if (!hash || typeof header.version !== "number" || !Array.isArray(raw.assumptions)) return null;

  const missing = missingIn(view);
  const fillable = missing.topics.filter((t) => !LISTS.has(topicPath(t)));
  const assumptions = rows(raw.assumptions).map((a) => assumptionOf(a, raw));
  const claims = new Map(rows(raw.assumptions).map((a) => [text(a.id), plain(a.claim).toLowerCase()]));
  const about = (label: string) =>
    [...claims].find(([, claim]) => claim.startsWith(`${label.toLowerCase()}: `))?.[0];

  const sections = rows(view.sections).flatMap((s): BriefSection[] => {
    const id = text(s.id);
    if (ELSEWHERE.has(id)) return [];
    const list = id === DETAILS ? detailRows(rows(s.rows)) : rows(s.rows).map((r) => rowOf(r, raw));
    const found = list.map((row) => {
      const assumptionId = about(row.label);
      return assumptionId ? { ...row, assumptionId } : row;
    });
    const lines = [
      ...found,
      ...fillable.filter((t) => HOME[topicPath(t).split(".")[0] ?? ""] === id).map(waiting),
    ];
    if (lines.length === 0) return [];
    return [{ id, title: plain(s.title), ...(id === DETAILS ? { folded: true } : {}), rows: lines }];
  });

  const needed = missing.topics.map(topicLabel).join("; ");
  return {
    version: header.version,
    hash,
    title: nameIn(raw) || title,
    oneLine: plain(raw.summary) || plain(header.idea_line),
    sections,
    assumptions,
    // a word alone is a leftover of Compass's own lists and asks nothing
    open: rows(raw.open_questions).flatMap((q) =>
      /\s/.test(text(q.text)) ? [{ id: text(q.id), text: plain(q.text) }] : [],
    ),
    lookup: rows(raw.research_requests).map((r) => ({
      id: text(r.id),
      text: plain(r.shown_to_user_as) || plain(r.topic),
    })),
    screens: screensOf(raw),
    counts: {
      screens: rows(raw.screens).length,
      areas: rows(raw.modules).length,
      roles: rows(raw.roles).length,
      journeys: rows(raw.flows).length,
    },
    blockers: [
      ...(needed ? [`Still needed: ${needed}. Fill it in here or tell me in the conversation.`] : []),
      ...missing.reasons,
    ],
  };
}
