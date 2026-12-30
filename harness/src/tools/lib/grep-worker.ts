/** Runs one search in a thread of its own, so a slow pattern can be stopped without freezing every worker. */
import { readFileSync } from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';

export interface GrepJob { files: { path: string; full: string }[]; source: string; flags: string; context: number; limit: number; lineMax: number }
export interface GrepAnswer { rows: string[]; matches: number; cut: boolean }

function short(line: string, at: number, max: number): string {
  if (line.length <= max) return line;
  const start = Math.max(0, Math.min(at - Math.floor(max / 4), line.length - max));
  return `${start > 0 ? '…' : ''}${line.slice(start, start + max)}… [line cut]`;
}

function search(job: GrepJob): GrepAnswer {
  const find = new RegExp(job.source, job.flags);
  const rows: string[] = [];
  let matches = 0;
  for (const file of job.files) {
    const bytes = readFileSync(file.full);
    if (bytes.subarray(0, 8000).includes(0)) continue;
    const lines = bytes.toString('utf8').split(/\r?\n/);
    let printed = -1;
    for (const [i, line] of lines.entries()) {
      const hit = find.exec(line);
      if (!hit) continue;
      if (matches === job.limit) return { rows, matches, cut: true };
      matches += 1;
      const from = Math.max(printed + 1, i - job.context);
      if (job.context && rows.length && from > printed + 1) rows.push('--');
      for (let n = from; n < i; n++) rows.push(`${file.path}-${n + 1}- ${short(lines[n]!, 0, job.lineMax)}`);
      if (i > printed) rows.push(`${file.path}:${i + 1}: ${short(line, hit.index, job.lineMax)}`);
      printed = Math.max(printed, i);
      for (let n = i + 1; n <= Math.min(lines.length - 1, i + job.context) && !find.test(lines[n]!); n++) {
        rows.push(`${file.path}-${n + 1}- ${short(lines[n]!, 0, job.lineMax)}`);
        printed = n;
      }
    }
  }
  return { rows, matches, cut: false };
}

parentPort?.postMessage(search(workerData as GrepJob));
