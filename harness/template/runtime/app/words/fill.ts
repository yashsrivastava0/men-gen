/** Puts values into a sentence once. A value that is not known gives nothing, never "{day}" (design 3.2). Pure. */
export function fill(text: string, values: Record<string, unknown> = {}): { text: string; missing: string[] } {
  const missing: string[] = [];
  const out = text.replace(/\{([A-Za-z_][A-Za-z0-9_.]*)\}/g, (_all, name: string) => {
    const v = values[name];
    if (v === undefined || v === null) {
      missing.push(name);
      return '';
    }
    return String(v);
  });
  return { text: missing.length ? out.replace(/ {2,}/g, ' ').trim() : out, missing };
}

/** The sentence of a key: the person's language, else the app's main language; null when nobody wrote it. */
export function findWord(all: Record<string, Record<string, string>>, key: string, language: string, main: string): string | null {
  return all[language]?.[key] ?? all[main]?.[key] ?? null;
}

/** An element ID as a key of the words: `SCR-006.cancel.class_started` is written `<route name>.cancel.class_started`. */
export function keyOfId(all: Record<string, Record<string, string>>, key: string, names: Record<string, string>, language: string, main: string): string {
  if (findWord(all, key, language, main) !== null) return key;
  const named = key.replace(/^SCR-[A-Z]?\d+(?=\.)/, (id) => names[id] ?? id);
  return named !== key && findWord(all, named, language, main) !== null ? named : key;
}

/** `one|other` forms: the key `tasks.count` may stand as `tasks.count.one` and `tasks.count.other`. */
export function pluralKey(all: Record<string, Record<string, string>>, key: string, count: number, language: string, main: string): string {
  let form = 'other';
  try {
    form = new Intl.PluralRules(language).select(count);
  } catch {
    form = count === 1 ? 'one' : 'other';
  }
  for (const f of [form, 'other']) if (findWord(all, `${key}.${f}`, language, main) !== null) return `${key}.${f}`;
  return key;
}

/** The first language of the phone that the app has, else the main one. */
export function chooseLanguage(appHas: readonly string[], phoneWants: readonly string[], chosen: string | null): string {
  if (chosen && appHas.includes(chosen)) return chosen;
  for (const want of phoneWants) {
    const hit = appHas.find((l) => l.toLowerCase() === want.toLowerCase())
      ?? appHas.find((l) => l.split('-')[0]?.toLowerCase() === want.split('-')[0]?.toLowerCase());
    if (hit) return hit;
  }
  return appHas[0] ?? 'en';
}

/** Element ID, with the entity of a repeated row: `SCR-006.done:task-1` (design 7.12). */
export function tidOf(id: string, entityId?: string | number | null): string {
  return entityId === undefined || entityId === null || entityId === '' ? id : `${id}:${entityId}`;
}
