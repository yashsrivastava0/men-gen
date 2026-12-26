/** What `done` returns: first word pass, fail or did-not-run, then the failures in groups, about 60 lines at most. */
import { join } from 'node:path';
import type { Problem, TaskRecord } from '../contracts/index.ts';
import { redact, writeAtomic } from '../core/index.ts';
import type { Judgement } from './types.ts';

const MAX = 58;

export async function verdictText(task: TaskRecord, j: Judgement, head = ''): Promise<string> {
  const lines = [`${j.verdict}: ${head || (j.verdict === 'pass' ? 'published' : j.why || `${j.problems.length} problem(s) on the newest app`)}`];
  const groups = Map.groupBy(j.problems, (p: Problem) => p.file ?? (p.screen ? `screen ${p.screen}` : 'the app'));
  for (const [where, list] of groups) {
    lines.push(where);
    for (const p of list) {
      lines.push(`  ${p.check}${p.line ? ` line ${p.line}` : ''}: ${p.message}`);
      if (p.expected !== undefined) lines.push(`    expected: ${p.expected}`);
      if (p.got !== undefined) lines.push(`    got:      ${p.got}`);
    }
  }
  lines.push(...j.notes);
  const all = lines.flatMap((l) => redact(l).split('\n'));
  if (all.length <= MAX) return all.join('\n');
  if (task.copy) await writeAtomic(join(task.copy, '.out/gate.txt'), `${all.join('\n')}\n`);
  return [...all.slice(0, MAX), `and ${all.length - MAX} more lines in .out/gate.txt`].join('\n');
}
