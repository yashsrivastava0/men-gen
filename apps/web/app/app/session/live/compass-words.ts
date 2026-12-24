import type { Source } from "../types";
import { capital, object, text } from "./json";

/**
 * Compass keeps what it knows under names of its own ("audience.segments"). These are the words it uses for
 * them in its Brief, so a topic has the same name in the questions; with the place it has in the Brief, when
 * that is another one.
 */
const TOPICS: Record<string, { label: string; path?: string }> = {
  "idea.summary": { label: "Your idea in one line" },
  "idea.category": { label: "Kind of app" },
  "idea.subcategory": { label: "Kind of app, in detail" },
  "idea.business_model": { label: "How it earns money" },
  "idea.problem_value": { label: "The problem it solves" },
  "idea.differentiator": { label: "What makes it different" },
  "context.geo": { label: "Country and city" },
  "context.scale_launch": { label: "Size and timing of launch" },
  "goals.primary": { label: "Main goal", path: "context.goals" },
  "goals.success_measures": { label: "How success is measured", path: "context.success_measures" },
  "audience.segments": { label: "Who it is for" },
  "audience.traits": { label: "What the users are like" },
  "audience.usage_context": { label: "Where and how it is used" },
  "apps.list": { label: "Apps needed", path: "apps" },
  "roles.list": { label: "Roles", path: "roles" },
  "scope.features": { label: "Features", path: "scope" },
  "scope.priority": { label: "What must be in the first version" },
  "scope.must_not": { label: "What it must not do" },
  "scope.references": { label: "Apps you like", path: "references" },
  "auth.methods": { label: "How people sign in", path: "access.auth_methods" },
  "auth.account_model": { label: "Account model", path: "access.account_model" },
  "onboarding.approvals": { label: "Who may join", path: "access.onboarding_approvals" },
  "brand.name": { label: "App or business name", path: "experience.brand.name" },
  "brand.assets": { label: "Logo and brand files", path: "experience.brand.assets" },
  "look.tone_words": { label: "Tone and mood", path: "experience.tone_words" },
  "look.visual_references": { label: "Looks you like", path: "experience.visual_references" },
  "look.density_mode": { label: "How full the screens are", path: "experience.density_mode" },
  locales: { label: "Languages", path: "experience.locales" },
  "devices.profile": { label: "Devices", path: "experience.devices" },
  "integrations.wanted": { label: "Services to connect", path: "integrations" },
  "integrations.mode": { label: "Real or sample connections", path: "integrations.preference" },
  "data.existing_systems": { label: "Existing systems and data" },
  "data.sensitive": { label: "Sensitive information" },
  "constraints.offline": { label: "Offline use" },
  "constraints.performance": { label: "Speed and load" },
  "constraints.accessibility": { label: "Accessibility needs" },
  "constraints.must_use": { label: "Things it must use" },
  "constraints.must_not": { label: "Things it must avoid" },
  "glossary.terms": { label: "Words we will use", path: "glossary" },
};

const topicOf = (id: string) => (Object.hasOwn(TOPICS, id) ? TOPICS[id] : undefined);

/** A number of Compass's own lists ("N48", "Q-002"): it means nothing to a person. */
const CODE = /^[A-Z]{1,4}[-_]?\d+$/;

/**
 * Something Compass wants to know, in a few words. One it made up for this idea is named after itself; "" when
 * all there is is a number, and the caller says it in another way. An id is never shown.
 */
export function topicLabel(id: string): string {
  const known = topicOf(id);
  if (known) return known.label;
  const own = id.replace(/^domain:/, "").split(".");
  const name = own.at(-1) ?? "";
  return CODE.test(name) ? "" : capital(name.replaceAll("_", " "));
}

/** A question in a few words, to name the line of its answer: its first sentence, cut at a word. */
export function shortQuestion(question: string, most = 42): string {
  const first = question.replace(/^\[mock\]\s*/i, "").split(/(?<=[.?!])\s/)[0] ?? "";
  const whole = first.replace(/[.?!:]+$/, "").trim();
  if (whole.length <= most) return whole;
  const cut = whole.slice(0, most + 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 12 ? cut.lastIndexOf(" ") : most).replace(/[,;]+$/, "")}…`;
}

/** Where Compass's Brief keeps it. */
export const topicPath = (id: string): string => topicOf(id)?.path ?? id;
export const isTopic = (id: string): boolean => topicOf(id) !== undefined;

/**
 * Words for a person. Now and then a code of Compass's own lists stands among them ("per_transaction_fee");
 * its words are plain enough once the lines between them are gone. Addresses stay as they are.
 */
export function plain(words: unknown): string {
  const said = text(words);
  if (said.includes("://") || said.includes("@")) return said;
  const clean = said.replace(/\b[a-z0-9]+(?:_[a-z0-9]+)+\b/g, (code) => code.replaceAll("_", " "));
  return clean === said ? said : /^[a-z0-9_]+$/.test(said) ? capital(clean) : clean;
}

const LANGUAGES = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });
const languageOf = (code: string): string => {
  try {
    return LANGUAGES.of(code) ?? code;
  } catch {
    return code;
  }
};

/** Compass keeps languages as codes: "Languages: mr, en" reads "Languages: Marathi, English". */
export const languages = (words: string): string => {
  const [, before = "", codes = ""] =
    words.match(/^((?:Languages: )?)([a-z]{2,3}(?:-[A-Z]{2})?(?:, ?[a-z]{2,3}(?:-[A-Z]{2})?)*)$/) ?? [];
  return codes ? before + codes.split(/, ?/).map(languageOf).join(", ") : words;
};

const READ =
  /^(I read .+): read (\d+)%; (\d+) statements?; (\d+) needs? confirming; (\d+) conflicts?(; .+)?\.$/s;

/**
 * What Compass found in a file or on a page. It writes "I read menu.pdf: read 100%; 12 statements; 3 need
 * confirming; 1 conflicts.": numbers for a programmer. Null when it says that it could not read it.
 */
export function readingWords(words: string): string | null {
  // given a second time: it was read the first time
  if (words === "I already have this file.") return words;
  const [, read, percent, found, confirm, conflicts, more = ""] = words.match(READ) ?? [];
  if (!read) return null;
  const pages = /; (\d+) pages? could not be read/.exec(more)?.[1];
  const things = (n: string | undefined) => (n === "1" ? "1 point" : `${n} points`);
  return [
    percent === "100" ? "" : ` I could read ${percent}% of it.`,
    pages ? ` ${pages === "1" ? "1 page" : `${pages} pages`} could not be read.` : "",
    found === "0"
      ? " I found nothing about your app in it."
      : ` I found ${things(found)} about your app in it.`,
    confirm === "0" ? "" : ` I am not sure about ${things(confirm)}.`,
    conflicts === "0" ? "" : ` ${things(conflicts)} said something different from what I had.`,
  ].reduce((all, part) => all + part, `${read}.`);
}

const isWords = (x: string | null): x is string => Boolean(x);

/** A value of Compass: words, a list, or a few named parts ({"city": "Pune"}), as one text or several. */
export function valueWords(value: unknown): string | string[] {
  if (Array.isArray(value)) return value.map((v) => [valueWords(v)].flat().join(", ")).filter(isWords);
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return plain(value);
  const { name } = object(value);
  if (typeof name === "string") return plain(name);
  return Object.values(object(value)).map(plain).filter(isWords).join(", ");
}

/** Where a piece of information came from. The first word that is known counts. */
export function sourceFrom(...marks: unknown[]): Source {
  for (const mark of marks) {
    switch (mark) {
      case "you_said":
      case "your_words":
        return "you";
      case "from_document":
      case "document":
        return "file";
      case "suggestion":
        return "suggested";
      case "typical":
        return "typical";
      case "assumed":
        return "assumed";
    }
  }
  return "suggested";
}
