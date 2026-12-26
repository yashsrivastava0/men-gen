/** logs/build.jsonl: one line per step. A new file at 50 MB, five old ones kept (design 8.7). */
import { rename, stat } from 'node:fs/promises';
import type { BuildLogLine, BuildRecord, Clock } from '../contracts/index.ts';
import { SerialQueue } from '../core/index.ts';
import { LineFile } from './lines.ts';

export function createLog(path: string, clock: Clock, build: () => BuildRecord | null, onProblem: (error: unknown) => void, maxBytes = 50_000_000, keep = 5) {
  let file = new LineFile<BuildLogLine>(path, false);
  const queue = new SerialQueue();
  let seq = 0;
  const old = (n: number) => path.replace(/\.jsonl$/, `.${n}.jsonl`);

  async function rotateWhenFull(): Promise<void> {
    const size = await stat(path).then((s) => s.size, () => 0);
    if (size < maxBytes) return;
    for (let n = keep - 1; n >= 1; n -= 1) {
      await rename(old(n), old(n + 1)).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
    await rename(path, old(1));
    file = new LineFile<BuildLogLine>(path, false);
  }

  return {
    async load(): Promise<void> {
      const last = (await file.read()).at(-1) ?? (await new LineFile<BuildLogLine>(old(1)).read()).at(-1);
      seq = Math.max(seq, last?.seq ?? 0);
    },
    write(line: Record<string, unknown>): void {
      seq += 1;
      const now = build();
      const row = { ts: clock.now().toISOString(), seq, build: now?.id ?? '', phase: now?.phase ?? '0', ...structuredClone(line) };
      queue.run(async () => {
        await rotateWhenFull();
        await file.append(row);
      }).catch(onProblem);
    },
    idle: () => queue.idle(),
  };
}
