/** Records with an ID, kept in memory and on disk. Memory changes at once; `save` resolves when the disk has it. */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { HarnessError, SerialQueue, redactDeep, writeAtomic } from '../core/index.ts';

export async function readRecord<T>(path: string): Promise<T | null> {
  const text = await readFile(path, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (text === null) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HarnessError('damaged_state', `The file ${path} is damaged. Nothing was changed. Put back a good copy of this file, then start again.`, { path });
  }
}

export const textOf = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

export interface Records<T> {
  load(): Promise<void>;
  all(): T[]; // copies, in the order they were made
  get(id: string): T | null;
  save(record: T): Promise<void>;
  idle(): Promise<unknown>;
}

/** `one-file-each`: <path>/<id>.json. `one-file`: all of them as a list in <path>. */
export function createRecords<T extends { id: string }>(path: string, shape: 'one-file-each' | 'one-file'): Records<T> {
  const records = new Map<string, T>();
  const queue = new SerialQueue();

  async function load(): Promise<void> {
    let found: T[] = [];
    if (shape === 'one-file') found = (await readRecord<T[]>(path)) ?? [];
    else {
      const names = (await readdir(path).catch(() => [] as string[])).filter((n) => n.endsWith('.json'));
      for (const name of names.sort()) {
        const record = await readRecord<T>(join(path, name));
        if (record) found.push(record);
      }
    }
    records.clear();
    for (const r of found) records.set(r.id, r);
  }

  return {
    load,
    all: () => [...records.values()].map((r) => structuredClone(r)),
    get: (id) => {
      const found = records.get(id);
      return found ? structuredClone(found) : null;
    },
    async save(record) {
      if (!/^[A-Za-z0-9_-]+$/.test(record.id)) throw new HarnessError('bad_id', `"${record.id}" cannot be the ID of a record.`);
      const kept = redactDeep(structuredClone(record));
      const before = records.get(record.id);
      records.set(record.id, kept);
      const text = shape === 'one-file' ? textOf([...records.values()]) : textOf(kept);
      const target = shape === 'one-file' ? path : join(path, `${record.id}.json`);
      try {
        await queue.run(() => writeAtomic(target, text));
      } catch (error) {
        if (records.get(record.id) === kept) {
          if (before) records.set(record.id, before);
          else records.delete(record.id);
        }
        throw error;
      }
    },
    idle: () => queue.idle(),
  };
}
