/** What a fault report holds beside the fault itself (design 7.17): the app log of its screen, and the tries before. */
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { readJson, writeAtomic } from './files.ts';

const TAIL_BYTES = 200_000;

/** The last lines of `logs/app.jsonl` about a screen; without a screen, the last error lines. */
export async function appLogLines(logs: string, screen: string | null, most = 20): Promise<string[]> {
  const file = await open(join(logs, 'app.jsonl'), 'r').catch(() => null);
  if (!file) return [];
  try {
    const { size } = await file.stat();
    const tail = Buffer.alloc(Math.min(size, TAIL_BYTES));
    await file.read(tail, 0, tail.length, size - tail.length);
    return tail.toString('utf8').split('\n').filter((l) => (screen ? l.includes(screen) : /error|fail/i.test(l))).slice(-most);
  } finally {
    await file.close();
  }
}

const triesFile = (logs: string, fault: string): string => join(logs, 'faults', `${fault}.tries.json`);
export const earlierTries = (logs: string, fault: string): Promise<string[]> => readJson<string[]>(triesFile(logs, fault)).catch(() => []);
export async function addTry(logs: string, fault: string, what: string): Promise<void> {
  await writeAtomic(triesFile(logs, fault), JSON.stringify([...(await earlierTries(logs, fault)), what]));
}

/** Said by `template/runtime/testing/vitest-setup.ts` of a call test that failed before it acted on the app; '' when none of the messages says so. */
export const noCallIn = (messages: string[]): string => /error no_call: [^\n]*?rows \}\)\./.exec(messages.join('\n'))?.[0] ?? '';
