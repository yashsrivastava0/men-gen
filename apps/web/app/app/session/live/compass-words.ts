import type { Source } from "../types";
import { capital, object, text } from "./json";

/**
 * Compass keeps what it knows under names of its own ("audience.segments"). Here they are in the site's
 * words, with the place each has in Compass's Brief when that is another one.
 */
const TOPICS: Record<string, { label: string; path?: string }> = {
  "idea.summary": { label: "Your idea" },
  "idea.category": { label: "Kind of app" },
  "idea.subcategory": { label: "Kind of app, in detail" },
  "idea.business_model": { label: "How it earns money" },
  "idea.problem_value": { label: "What it solves" },
  "idea.differentiator": { label: "What makes it different" },
  "context.geo": { label: "Country and city" },
  "context.scale_launch": { label: "Size at the start" },
  "goals.primary": { label: "Main goal", path: "context.goals" },
  "goals.success_measures": { label: "How you know it works", path: "context.success_measures" },
  "audience.segments": { label: "Who it is for" },
  "audience.traits": { label: "What they are like" },
  "audience.usage_context": { label: "Where they use it" },
  "apps.list": { label: "Which apps", path: "apps" },
  "roles.list": { label: "Who does what", path: "roles" },
  "scope.features": { label: "What it does", path: "scope" },
  "scope.priority": { label: "First version" },
  "scope.must_not": { label: "What it must not do" },
  "scope.references": { label: "Apps you like", path: "references" },
  "auth.methods": { label: "How people sign in", path: "access.auth_methods" },
  "auth.account_model": { label: "Accounts", path: "access.account_model" },
  "onboarding.approvals": { label: "Who may join", path: "access.onboarding_approvals" },
  "brand.name": { label: "Name", path: "experience.brand.name" },
  "brand.assets": { label: "Logo and brand", path: "experience.brand.assets" },
  "look.tone_words": { label: "Tone and mood", path: "experience.tone_words" },
  "look.visual_references": { label: "Looks you like", path: "experience.visual_references" },
  "look.density_mode": { label: "How full the screens are", path: "experience.density_mode" },
  locales: { label: "Languages", path: "experience.locales" },
  "devices.profile": { label: "Devices", path: "experience.devices" },
  "integrations.wanted": { label: "Services to connect", path: "integrations" },
  "integrations.mode": { label: "Real or sample connections", path: "integrations.preference" },
  "data.existing_systems": { label: "What you use today" },
  "data.sensitive": { label: "Private information" },
  "constraints.offline": { label: "Without internet" },
  "constraints.performance": { label: "Speed" },
  "constraints.accessibility": { label: "Accessibility" },
  "constraints.must_use": { label: "Must use" },
  "constraints.must_not": { label: "Must avoid" },
  "glossary.terms": { label: "Your words", path: "glossary" },
};

const topicOf = (id: string) => (Object.hasOwn(TOPICS, id) ? TOPICS[id] : undefined);

/** Something Compass wants to know, in a few words. One it made up for this idea is named after itself. */
export function topicLabel(id: string): string {
  const known = topicOf(id);
  if (known) return known.label;
  const own = id.replace(/^domain:/, "").split(".");
  return capital((own.at(-1) ?? id).replaceAll("_", " "));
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
