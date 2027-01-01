/** `say(key, values)`: a sentence of the app in the person's language. Unknown keys and values are type errors. */
import { app } from '@generated/app';
import { routes } from '@generated/routes';
import { words } from '@generated/words';
import type { WordKey, WordValues } from '@generated/words';
import { host } from '../moving/host';
import { fill, findWord, keyOfId, pluralKey } from './fill';
import { language } from './language';

type Args<K extends WordKey> = K extends keyof WordValues ? [values: WordValues[K]] : [];
const all = words as unknown as Record<string, Record<string, string>>;
const told = new Set<string>();
// a button's outcome is asked for by its ID; the book writes the sentence under the screen's name
const named = Object.fromEntries(Object.values(routes).map((r) => [r.screen, r.name]));

function once(event: string, data: Record<string, unknown>): void {
  const id = `${event}:${JSON.stringify(data)}`;
  if (told.has(id)) return;
  told.add(id);
  host.log(event, data);
}

export function say<K extends WordKey>(key: K, ...args: Args<K>): string {
  return sayAny(key as string, args[0] as Record<string, unknown> | undefined);
}

/** The same for a key that is only known while running (messages, `when_missing` lines). '' when nobody wrote it. */
export function sayAny(key: string, values?: Record<string, unknown>): string {
  const main = app.languages[0] ?? 'en';
  const now = language();
  const count = values?.count;
  const wanted = keyOfId(all, key, named, now, main);
  const real = typeof count === 'number' ? pluralKey(all, wanted, count, now, main) : wanted;
  const text = findWord(all, real, now, main);
  if (text === null) {
    once('word_missing', { key, language: now });
    return '';
  }
  const done = fill(text, values);
  if (done.missing.length) once('word_value_missing', { key, missing: done.missing });
  return done.text;
}

/** true when the app has this sentence in any language it may show */
export const hasWord = (key: string): boolean => findWord(all, keyOfId(all, key, named, language(), app.languages[0] ?? 'en'), language(), app.languages[0] ?? 'en') !== null;
