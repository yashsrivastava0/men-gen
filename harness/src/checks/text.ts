/** What the model reads after `check` (design 7.3): verdict first, grouped by file, sorted, how much was cut. */
import type { CheckStep, Problem, Verdict } from '../contracts/index.ts';
import { redact } from '../core/index.ts';
import { sortProblems } from './deps.ts';

const PER_FILE = 10;
const IN_ALL = 40;

export function verdictOf(steps: CheckStep[]): Verdict {
  if (steps.some((s) => s.verdict === 'fail')) return 'fail';
  return steps.length === 0 || steps.some((s) => s.verdict === 'did-not-run') ? 'did-not-run' : 'pass';
}

export function reportText(steps: CheckStep[], notes: string[] = []): string {
  const verdict = verdictOf(steps);
  const bad = steps.filter((s) => s.verdict !== 'pass').map((s) => `${s.name} ${s.verdict}`);
  const lines = [`check: ${verdict}${bad.length ? `  ${bad.join(', ')}` : ''}`];
  for (const s of steps) if (s.verdict === 'did-not-run') lines.push(`${s.name} did-not-run: ${s.why ?? 'no reason given'}`);
  const byFile = new Map<string, Problem[]>();
  for (const p of sortProblems(steps.flatMap((s) => s.problems))) byFile.set(p.file ?? 'app', [...(byFile.get(p.file ?? 'app') ?? []), p]);
  let shown = 0; let cut = 0; const cutFiles = new Set<string>();
  for (const [file, list] of byFile) {
    const take = list.slice(0, Math.max(0, Math.min(PER_FILE, IN_ALL - shown)));
    if (take.length) lines.push(file, ...take.map((p) => `  ${p.check}${p.line ? ` line ${p.line}` : ''}: ${p.message}`));
    shown += take.length;
    if (list.length > take.length) { cut += list.length - take.length; cutFiles.add(file); }
  }
  if (cut) lines.push(`and ${cut} more in ${cutFiles.size} file${cutFiles.size === 1 ? '' : 's'}`);
  return redact([...lines, ...notes].join('\n'));
}
