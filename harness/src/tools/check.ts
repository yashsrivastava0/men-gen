/** Runs the checks on the copy (design 7.3). */
import type { CheckReport } from '../contracts/index.ts';
import { safeRead } from './lib/guard.ts';
import { list } from './lib/args.ts';
import { starts, within, withSeat } from './lib/limit.ts';
import { cap } from './lib/text.ts';
import type { Session, ToolSpec } from './lib/types.ts';

export async function runCheck(s: Session, signal: AbortSignal, ms: number, paths?: string[]): Promise<CheckReport> {
  return withSeat(s, signal, () => within(ms, signal, async (inner) => s.deps.checks.check({
    appDir: s.copy, task: s.deps.state.task(s.taskId), model: await s.deps.models.load(s.copy), ...(paths?.length ? { paths } : {}), signal: inner,
  })));
}

export const check: ToolSpec = {
  name: 'check',
  description: 'Check your files: house rules, types, lint, the book, unit tests. It changes nothing and says how to fix each problem. Leave paths out to check everything you changed.',
  parameters: { type: 'object', properties: { paths: { type: 'array', items: { type: 'string' }, description: 'Only these files' } } },
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const paths: string[] = [];
    for (const p of list(input.paths)) paths.push((await safeRead(s, p)).path);
    const report = await runCheck(s, call.signal, 180_000, paths);
    return { text: await cap(s, starts('check', report.text, report.verdict)), details: { verdict: report.verdict } };
  },
};
