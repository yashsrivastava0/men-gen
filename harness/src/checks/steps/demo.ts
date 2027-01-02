/**
 * Part of step 7: a worker's demo rows are loaded as the app would load them. Types cannot see that a row points at one
 * that is not there; the app server would only find it when it starts, one row at a time.
 */
import { join } from 'node:path';
import type { Problem, Processes } from '../../contracts/index.ts';
import { exists, messageOf } from '../../core/index.ts';
import { kindOf, problem } from '../deps.ts';

const PROGRAM = 'runtime/server/demo-check.ts';
const LIMIT_MS = 120_000;
const AT_MOST = 12;

export async function demoRows(o: { appDir: string; files: string[]; processes: Processes; signal?: AbortSignal }): Promise<{ problems: Problem[] } | { why: string }> {
  const file = o.files.find((f) => kindOf(f) === 'demo');
  // an app made before this program was part of the template has none
  if (!file || !(await exists(join(o.appDir, PROGRAM)))) return { problems: [] };
  let run;
  try {
    run = await o.processes.run([join(o.appDir, 'node_modules/.bin/tsx'), PROGRAM], { cwd: o.appDir, timeoutMs: LIMIT_MS, sandbox: 'model-code', writable: [join(o.appDir, '.out')], ...(o.signal ? { signal: o.signal } : {}) });
  } catch (e) { return { why: `the demo rows could not be loaded: ${messageOf(e)}` }; }
  if (run.timedOut) return { why: `loading the demo rows took longer than ${LIMIT_MS / 1000} seconds` };
  const line = run.stdout.split('\n').findLast((l) => l.startsWith('{"problems":'));
  if (!line) {
    // the worker's own file stops before anything is loaded: that is its fault, and the last words say how
    const said = run.stderr.split('\n').map((l) => l.trim()).filter((l) => /error/i.test(l)).slice(0, 2).join(' ').slice(0, 300);
    return said && run.code ? { problems: [problem('demo', file, null, `The demo rows cannot be loaded: ${said}`)] } : { why: `the demo rows gave no answer (code ${run.code})` };
  }
  const found = (JSON.parse(line) as { problems: string[] }).problems;
  const more = found.length - AT_MOST;
  return { problems: found.slice(0, AT_MOST).map((text, i) => problem('demo', file, null, i === AT_MOST - 1 && more > 0 ? `${text} And ${more} more like these.` : text)) };
}
