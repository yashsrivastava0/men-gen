/** `ask(...)`: "Are you sure?" as a sheet drawn by frontend/base; answers true or false. One at a time, others wait. */
import type { WordKey } from '@generated/words';
import { createStore } from '../moving/store';
import { hasWord, sayAny } from './say';

export interface AskWords { title: string; text?: string; yes?: string; no?: string; danger?: boolean; testID?: string }
export interface AskRequest extends AskWords { id: number; yes: string; no: string; testID: string; answer(yes: boolean): void }

const waiting = createStore<readonly AskRequest[]>([]);
let last = 0;

/**
 * `ask('task_write.asks')` takes the sentence of a key, with `<key>.yes` and `<key>.no` for the buttons when written;
 * `ask({ title, text, yes, no, danger })` takes ready texts.
 */
export function ask(what: WordKey | AskWords, values?: Record<string, unknown>): Promise<boolean> {
  const words: AskWords = typeof what === 'object' ? what : keyWords(what as string, values);
  return new Promise((resolve) => {
    const id = ++last;
    const answer = (yes: boolean) => {
      if (!waiting.get().some((r) => r.id === id)) return;
      waiting.set((all) => all.filter((r) => r.id !== id));
      resolve(yes);
    };
    waiting.set((all) => [...all, { ...words, yes: words.yes ?? 'OK', no: words.no ?? '\u2715', testID: words.testID ?? 'ask', id, answer }]);
  });
}

function keyWords(key: string, values?: Record<string, unknown>): AskWords {
  const part = (end: string) => (hasWord(`${key}.${end}`) ? sayAny(`${key}.${end}`, values) : '');
  const [text, yes, no] = [part('text'), part('yes'), part('no')];
  return { title: sayAny(key, values), testID: key, ...(text ? { text } : {}), ...(yes ? { yes } : {}), ...(no ? { no } : {}) };
}

/** For the ask host of frontend/base: the one to show now, or null. */
export const useAskRequest = (): AskRequest | null => waiting.useValue()[0] ?? null;
/** Every question that waits. */
export const useAskRequests = (): readonly AskRequest[] => waiting.useValue();
/** After a sign-out or a reset nothing old may still ask. */
export const dropAsks = () => {
  for (const r of waiting.get()) r.answer(false);
};
