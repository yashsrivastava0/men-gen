/** What `done` returns: first word pass, fail or did-not-run, then the failures in groups, about 60 lines at most. */
import { join } from 'node:path';
import type { CheckReport, Problem, TaskRecord } from '../contracts/index.ts';
import { redact, writeAtomic } from '../core/index.ts';
import type { Judgement } from './types.ts';

const MAX = 58;
const LOG_FILES = 20;

/** The files of a build log line, cut to a count. */
export function logFiles(files: readonly { path: string }[]): { files?: string[]; more_files?: number } {
  const paths = [...new Set(files.map((f) => f.path))].sort();
  if (!paths.length) return {};
  return { files: paths.slice(0, LOG_FILES), ...(paths.length > LOG_FILES ? { more_files: paths.length - LOG_FILES } : {}) };
}

/** Who and what a build log line of one task is about (requirement 15); `failed`: tries counted as failed so far. */
export function logAbout(task: TaskRecord, failed: number): Record<string, unknown> {
  return {
    task: task.id, role: task.role, ...(task.screen ? { screen: task.screen } : task.screens?.length ? { screens: task.screens } : {}),
    try: failed + 1, ...logFiles(task.files ?? []),
  };
}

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

/** How long each step of a check took, for the build log (S12). */
export function tookOf(report: CheckReport): { ms: number; took: Record<string, number> } {
  const took = Object.fromEntries(report.steps.map((s) => [s.name, s.ms]));
  return { ms: Object.values(took).reduce((a, b) => a + b, 0), took };
}
