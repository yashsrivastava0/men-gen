/** The end of a log file, filtered, for the owner's drawer. Reads at most the last 2 MB. */
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import type { BuildPaths } from '../contracts/index.ts';
import { redact } from '../core/index.ts';

const TAIL = 2_000_000;
export interface LogQuery { source: 'build' | 'app'; kind?: string; result?: string; screen?: string; task?: string; contains?: string; lines: number }

export async function readLogs(paths: BuildPaths, q: LogQuery): Promise<Record<string, unknown>[]> {
  const file = await open(join(paths.logs, `${q.source}.jsonl`), 'r').catch(() => null);
  if (!file) return [];
  try {
    const { size } = await file.stat();
    const start = Math.max(0, size - TAIL);
    const buffer = Buffer.alloc(size - start);
    await file.read(buffer, 0, buffer.length, start);
    const rows: Record<string, unknown>[] = [];
    const lines = redact(buffer.toString('utf8')).split('\n');
    if (start > 0) lines.shift(); // cut in the middle
    for (const line of lines) {
      if (!line || (q.contains && !line.toLowerCase().includes(q.contains.toLowerCase()))) continue;
      let row: Record<string, unknown>;
      try {
        row = JSON.parse(line) as Record<string, unknown>;
      } catch {
        continue; // a line still being written
      }
      // a line about several screens or tasks holds them in `screens` or `tasks`
      const same = (key: 'kind' | 'result' | 'screen' | 'task') => !q[key] || row[key] === q[key] || (Array.isArray(row[`${key}s`]) && (row[`${key}s`] as unknown[]).includes(q[key]));
      if (same('kind') && same('result') && same('screen') && same('task')) rows.push(row);
    }
    return rows.slice(-q.lines);
  } finally {
    await file.close();
  }
}
