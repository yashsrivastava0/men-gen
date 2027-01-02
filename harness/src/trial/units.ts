/** Vitest for tests/rules, tests/calls and tests/generated: the same result form as the browser tests. */
import { join, relative } from 'node:path';
import { HARNESS_ROOT, exists, freshBoxFolder, listFiles, newId, noCallIn, readBoxFile, removeBoxPath } from '../core/index.ts';
import { appOfTests, clean, short, testsRoot } from './common.ts';
import type { TrialDeps } from './common.ts';
import { broken, facts, named, summarise } from './report.ts';
import type { TestResult } from './report.ts';
import type { TestRun } from './types.ts';

interface VitestReport { testResults?: { name: string; message?: string; assertionResults?: { title: string; fullName: string; status: string; duration?: number; failureMessages?: string[] }[] }[] }
const LIMIT_MS = 300_000;

/** The first message is the failure; that the test never acted on the app (vitest-setup.ts) is said before it. */
function failure(messages: string[]): ReturnType<typeof facts> {
  const first = facts(messages[0] ?? '');
  const noCall = noCallIn(messages);
  return noCall ? { ...first, message: short(`${noCall} It said: ${first.message}`, 600) } : first;
}

export function createRunUnits(deps: TrialDeps) {
  /** `from`: filled with the file of each result, so that only the failing files are run again */
  async function once(o: { appDir: string; root: string; files: string[]; from?: Map<TestResult, string>; signal?: AbortSignal }): Promise<TestResult[] | string> {
    const own = join(o.appDir, 'node_modules', '.bin', 'vitest');
    const vitest = (await exists(own)) ? own : join(HARNESS_ROOT, 'node_modules', '.bin', 'vitest');
    const folder = `.out/units/${newId('pub').slice(4)}`;
    const dir = join(o.appDir, folder);
    await freshBoxFolder(o.appDir, folder);
    try {
      const report = join(dir, 'report.json');
      const result = await deps.processes.run([vitest, 'run', '--reporter=json', `--outputFile=${report}`, ...o.files], {
        cwd: o.appDir, timeoutMs: LIMIT_MS, sandbox: 'model-code', reads: [appOfTests(o.root)], writable: [dir], env: { TMPDIR: dir, FORCE_COLOR: '0' },
        ...(o.signal ? { signal: o.signal } : {}),
      });
      o.signal?.throwIfAborted();
      const text = await readBoxFile(o.appDir, `${folder}/report.json`).catch(() => null);
      if (text === null) return result.timedOut ? `the tests took longer than ${LIMIT_MS / 60_000} minutes` : `the test runner ended with code ${result.code}: ${short(clean(result.stderr || result.stdout, o.appDir).trim(), 600)}`;
      return (JSON.parse(text) as VitestReport).testResults?.flatMap((file) => {
        if (!file.assertionResults?.length) return [broken(relative(o.root, file.name), null, `the file cannot be loaded: ${short(clean(file.message ?? '', o.appDir), 400)}`)];
        return file.assertionResults.map((a): TestResult => {
          const base = { ...named(a.fullName, a.title, '', null), ms: Math.round(a.duration ?? 0) };
          const result: TestResult = a.status === 'passed' ? base
            : a.status !== 'failed' ? { ...base, verdict: 'did-not-run', message: 'the test was skipped' }
            : { ...base, verdict: 'fail', ...failure((a.failureMessages ?? []).map((m) => clean(m, o.appDir))) };
          o.from?.set(result, file.name);
          return result;
        });
      }) ?? [];
    } finally {
      await removeBoxPath(o.appDir, folder);
    }
  }

  return async function runUnits(o: { appDir: string; testsDir: string; folders?: string[]; signal?: AbortSignal }): Promise<TestRun> {
    const began = deps.clock.ms();
    const run = await units(o);
    deps.state.log({ kind: 'trial', result: run.verdict, step: 'unit tests', tests: run.results.length, ms: Math.round(deps.clock.ms() - began) }); // S12
    return run;
  };

  async function units(o: { appDir: string; testsDir: string; folders?: string[]; signal?: AbortSignal }): Promise<TestRun> {
    const root = await testsRoot(o.testsDir);
    const files: string[] = [];
    for (const folder of o.folders ?? ['rules', 'calls', 'generated']) {
      files.push(...(await listFiles(join(root, folder))).filter((f) => /\.(test|spec)\.ts$/.test(f)).map((f) => join(root, folder, f)));
    }
    if (!files.length) return summarise([broken('tests', null, 'no tests were found')], []);
    const from = new Map<TestResult, string>();
    const first = await once({ ...o, root, files, from });
    if (typeof first === 'string') return summarise([broken('tests', null, first)], []);
    const results = [...first];
    const failing = (): TestResult[] => results.filter((r) => r.verdict === 'fail' && !r.unsteady);
    for (let run = 0; run < deps.config.settings.tests.reruns && failing().length; run += 1) {
      const again = await once({ ...o, root, files: [...new Set(failing().map((r) => from.get(r)!))] });
      if (typeof again === 'string') break;
      results.forEach((r) => {
        if (r.verdict === 'fail' && again.some((a) => a.title === r.title && a.id === r.id && a.verdict === 'pass')) r.unsteady = true;
      });
    }
    return summarise(results.length ? results : [broken('tests', null, 'the runner found no test')], []);
  }
}
