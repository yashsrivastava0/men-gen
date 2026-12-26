/** state/transcripts/<conversation>.jsonl: one row per model attempt, so a run can be replayed (design 8.7). */
import { join } from 'node:path';
import { HarnessError } from '../core/index.ts';
import { LineFile } from './lines.ts';

export function createTranscripts(dir: string) {
  const open = new Map<string, LineFile<unknown>>();
  return {
    of(conversation: string): { append(row: unknown): Promise<void>; read(): Promise<unknown[]> } {
      if (!/^[A-Za-z0-9_-]+$/.test(conversation)) throw new HarnessError('bad_id', `"${conversation}" cannot be the ID of a conversation.`);
      let file = open.get(conversation);
      if (!file) open.set(conversation, (file = new LineFile(join(dir, `${conversation}.jsonl`))));
      const kept = file;
      return { append: (row) => kept.append(row), read: () => kept.read() };
    },
    idle: () => Promise.all([...open.values()].map((f) => f.idle())),
  };
}
