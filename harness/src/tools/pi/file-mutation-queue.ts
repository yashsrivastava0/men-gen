/**
 * One change at a time for one file; other files are not held up.
 * Copied from Pi 1.12.0 (MIT, see LICENSE): packages/coding-agent/src/core/tools/file-mutation-queue.ts.
 * Changed: one path instead of several spellings; keys are lower case, because the Mac disk ignores case.
 */
import { realpath } from 'node:fs/promises';
import { resolve } from 'node:path';

const queues = new Map<string, Promise<void>>();
let registration: Promise<void> = Promise.resolve();

async function keyOf(path: string): Promise<string> {
  const full = resolve(path);
  return (await realpath(full).catch(() => full)).normalize('NFC').toLowerCase();
}

export async function withFileMutationQueue<T>(path: string, job: () => Promise<T>): Promise<T> {
  let release!: () => void;
  const mine = new Promise<void>((done) => (release = done));
  const registered = registration.then(async () => {
    const key = await keyOf(path);
    const before = queues.get(key) ?? Promise.resolve();
    const chained = before.then(() => mine);
    queues.set(key, chained);
    return { key, before, chained };
  });
  registration = registered.then(() => undefined, () => undefined);
  const { key, before, chained } = await registered;
  await before;
  try {
    return await job();
  } finally {
    release();
    if (queues.get(key) === chained) queues.delete(key);
  }
}
