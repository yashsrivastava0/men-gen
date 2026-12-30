/** `say(key, values)`: a sentence of the app in the person's language. Unknown keys and values are type errors. */
import { app } from '@generated/app';
import { words } from '@generated/words';
import type { WordKey, WordValues } from '@generated/words';
import { host } from '../moving/host';
import { fill, findWord, pluralKey } from './fill';
import { language } from './language';

type Args<K extends WordKey> = K extends keyof WordValues ? [values: WordValues[K]] : [];
const all = words as unknown as Record<string, Record<string, string>>;
const told = new Set<string>();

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
  const real = typeof count === 'number' ? pluralKey(all, key, count, now, main) : key;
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
export const hasWord = (key: string): boolean => findWord(all, key, language(), app.languages[0] ?? 'en') !== null;
