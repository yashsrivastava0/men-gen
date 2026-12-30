/** The words of the app: one file per language, and types that make an unknown key or a missing value an error. */
import type { AppModel } from '../../contracts/index.ts';
import { canonicalJson } from '../../core/index.ts';
import { imports } from './code.ts';
import { compare, file, property, quote, sortedKeys, union } from '../shared/text.ts';

export function wordFiles(model: AppModel): Map<string, string> {
  const out = new Map<string, string>();
  const languages = [...new Set([...model.app.languages, ...sortedKeys(model.words)])].map(languageName);
  const keys = new Set<string>();
  const values = new Map<string, Set<string>>();
  for (const language of languages) {
    const texts: [string, string][] = [];
    for (const [key, word] of Object.entries(model.words[language] ?? {})) {
      keys.add(key);
      texts.push([key, word.text]);
      const known = values.get(key) ?? new Set<string>();
      for (const name of word.placeholders) known.add(name);
      if (known.size) values.set(key, known);
    }
    out.set(`shared/generated/words/${language}.json`, canonicalJson(Object.fromEntries(texts)));
  }
  const plural = pluralKeys(keys, values);
  const sorted = [...keys].sort(compare);
  const typed = [...values].sort(([a], [b]) => compare(a, b)).map(([key, names]) =>
    `  ${property(key)}: { ${[...names].sort(compare).map((name) => `${property(name)}: ${name === 'count' && plural.has(key) ? 'number' : 'WordValue'}`).join('; ')} };`);
  out.set('shared/generated/words/index.ts', file([
    ...languages.map((language, i) => imports(`words${i}`, `./${language}.json`)),
    '',
    '/** `null` or `undefined`: not known yet. Then nothing is shown in its place, never the name in braces. */',
    'export type WordValue = string | number | null | undefined;',
    '',
    `export type WordKey =${sorted.length ? sorted.map((key) => `\n  | ${quote(key)}`).join('') : ' never'};`,
    '',
    '/** Only the keys whose text holds values. */',
    'export interface WordValues {',
    ...typed,
    '}',
    '',
    `export type Language = ${union(languages)};`,
    '',
    '/** Language -> key -> text. A key missing in a language is shown in the first one. */',
    `export const words: Record<Language, Partial<Record<WordKey, string>>> = { ${languages.map((language, i) => `${property(language)}: words${i}`).join(', ')} };`,
  ]));
  return out;
}

/**
 * `x.one` and `x.other` are said as `say('x', { count })`: the runtime picks the form (app/words/fill.ts). So `x` is a
 * key too, and it needs `count`, a number, and every value of its forms. Added here; returns the keys it added.
 */
function pluralKeys(keys: Set<string>, values: Map<string, Set<string>>): Set<string> {
  const added = new Set<string>();
  for (const other of [...keys]) {
    if (!other.endsWith('.other')) continue;
    const base = other.slice(0, -'.other'.length);
    // a choice that happens to be called "other" is no plural
    if (keys.has(base) || (!keys.has(`${base}.one`) && !values.get(other)?.has('count'))) continue;
    const names = ['zero', 'one', 'two', 'few', 'many', 'other'].flatMap((form) => [...(values.get(`${base}.${form}`) ?? [])]);
    values.set(base, new Set(['count', ...names]));
    added.add(base);
  }
  for (const base of added) keys.add(base);
  return added;
}

/** `en`, `pt-BR`. It becomes a file name, so nothing else is let through. */
function languageName(language: string): string {
  return language.replace(/[^A-Za-z0-9-]+/g, '-') || 'en';
}
