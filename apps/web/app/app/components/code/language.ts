import type { Extension } from "@codemirror/state";
import type { CodeLanguage } from "~/session/types";

/** The language of a file, from its name. */
export function languageOf(path: string): CodeLanguage {
  const end = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  if (end === "tsx" || end === "jsx") return "tsx";
  if (end === "ts" || end === "js" || end === "mjs") return "ts";
  if (end === "json" || end === "sql" || end === "md") return end;
  return end === "yaml" || end === "yml" ? "yaml" : "text";
}

const loaded = new Map<CodeLanguage, Promise<Extension>>();

/** The colours of a language; each is a file of its own, loaded the first time it is needed. */
export function loadLanguage(language: CodeLanguage): Promise<Extension> {
  const known = loaded.get(language);
  if (known) return known;
  const load = LOAD[language]().catch(() => {
    loaded.delete(language); // offline for a moment: plain text now, colours the next time
    return [];
  });
  loaded.set(language, load);
  return load;
}

const LOAD: Record<CodeLanguage, () => Promise<Extension>> = {
  tsx: async () => (await import("./languages/script")).tsx,
  ts: async () => (await import("./languages/script")).ts,
  json: async () => (await import("./languages/json")).json,
  sql: async () => (await import("./languages/sql")).sql,
  md: async () => (await import("./languages/markdown")).markdown,
  yaml: async () => (await import("./languages/yaml")).yaml,
  text: async () => [],
};
