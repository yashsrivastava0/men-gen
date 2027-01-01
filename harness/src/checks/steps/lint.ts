/** Step 5, lint: ESLint of the copy with the template's settings, changed files only, cache in the copy's .out. */
import { join, relative, sep } from 'node:path';
import type { Problem, Processes } from '../../contracts/index.ts';
import { exists, messageOf } from '../../core/index.ts';
import { isCode, problem } from '../deps.ts';

/** On a busy Mac ESLint needed more than 90 s (measured 2026-12-27, load 28). */
const LIMIT_MS = 240_000;

interface LintFile { filePath: string; messages: { ruleId: string | null; line?: number; message: string; severity: number }[] }

export async function lintFiles(o: { appDir: string; template: string; files: string[]; processes: Processes; signal?: AbortSignal }): Promise<{ problems: Problem[] } | { why: string }> {
  const files = o.files.filter(isCode);
  if (files.length === 0) return { problems: [] };
  const program = join(o.appDir, 'node_modules/.bin/eslint');
  const settings = join(o.template, 'eslint.config.js');
  if (!(await exists(program))) return { why: 'ESLint is not in the libraries of the copy' };
  if (!(await exists(settings))) return { why: 'the template has no eslint.config.js' };
  // staging is made anew for each batch and keeps only .out/cache: without the cache the whole app was linted again each time
  const cmd = [program, '--config', settings, '--no-inline-config', '--format', 'json', '--cache', '--cache-location', join(o.appDir, '.out/cache/eslint/'), ...files];
  let run;
  try {
    run = await o.processes.run(cmd, { cwd: o.appDir, timeoutMs: LIMIT_MS, sandbox: 'model-code', writable: [join(o.appDir, '.out')], ...(o.signal ? { signal: o.signal } : {}) });
  } catch (e) { return { why: `ESLint did not start: ${messageOf(e)}` }; }
  if (run.timedOut) return { why: `ESLint took longer than ${LIMIT_MS / 1000} seconds` };
  let answer: LintFile[];
  try { answer = JSON.parse(run.stdout) as LintFile[]; } catch { return { why: `ESLint ended without an answer: ${(run.stderr || run.stdout).split('\n').find((l) => l.trim())?.slice(0, 160) ?? `code ${run.code}`}` }; }
  return {
    problems: answer.flatMap((f) => f.messages.filter((m) => m.severity === 2 || !m.ruleId).map((m) => problem(m.ruleId ?? 'lint', relative(o.appDir, f.filePath).split(sep).join('/'), m.line ?? null, m.message.split('\n')[0]!.slice(0, 220)))),
  };
}
