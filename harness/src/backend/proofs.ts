/**
 * The proofs that are vitest runs inside the app: the store rules on both stores, and the call tests on the database.
 * The files that are run are the app's own, under runtime/server/store/proofs (design 3.9).
 */
import { join, relative } from 'node:path';
import type { Processes, Verdict } from '../contracts/index.ts';
import { exists, freshBoxFolder, newId, readBoxFile, redact, removeBoxPath } from '../core/index.ts';

export const PROOF_FOLDER = 'runtime/server/store/proofs';
export const TEST_PROOFS = {
  contract_memory: [`${PROOF_FOLDER}/memory.proof.ts`],
  contract_pg: [`${PROOF_FOLDER}/pg.proof.ts`],
  calls_pg: ['tests/calls'],
} as const;
export type TestProof = keyof typeof TEST_PROOFS;
export interface ProofResult { verdict: Verdict; say: string; tests: number }

interface Report { testResults?: { name: string; message?: string; assertionResults?: { fullName: string; status: string; failureMessages?: string[] }[] }[] }
const LIMIT_MS = 480_000;

export async function runTestProof(processes: Processes, o: { appDir: string; proof: TestProof; signal?: AbortSignal }): Promise<ProofResult> {
  const nothing = (say: string): ProofResult => ({ verdict: 'did-not-run', say, tests: 0 });
  const vitest = join(o.appDir, 'node_modules/.bin/vitest');
  if (!(await exists(vitest))) return nothing('The test runner is not installed in the app.');
  if (!(await exists(join(o.appDir, PROOF_FOLDER, 'vitest.config.ts')))) return nothing(`The app has no ${PROOF_FOLDER}.`);
  const folder = `.out/proofs/${newId('pub').slice(4)}`;
  const out = join(o.appDir, folder);
  await freshBoxFolder(o.appDir, folder);
  try {
    const report = join(out, 'report.json');
    const marks = join(out, 'started-on-the-database.txt');
    const cmd = [vitest, 'run', '--config', `${PROOF_FOLDER}/vitest.config.ts`, '--reporter=json', `--outputFile=${report}`, ...TEST_PROOFS[o.proof]];
    const run = await processes.run(cmd, {
      cwd: o.appDir, timeoutMs: LIMIT_MS, sandbox: 'model-code', writable: [out], env: { TMPDIR: out, FORCE_COLOR: '0', MDE_PROOF_MARKS: marks },
      ...(o.signal ? { signal: o.signal } : {}),
    });
    const text = await readBoxFile(o.appDir, `${folder}/report.json`).catch(() => null);
    if (text === null) return nothing(redact(run.timedOut ? 'The tests took too long and were stopped.' : `The test runner gave no report: ${(run.stderr || run.stdout).trim().slice(-600)}`));
    const started = o.proof === 'calls_pg' ? (await readBoxFile(o.appDir, `${folder}/started-on-the-database.txt`).catch(() => '')).split('\n') : null;
    return judge(JSON.parse(text) as Report, run.code, o.appDir, started);
  } finally {
    await removeBoxPath(o.appDir, folder);
  }
}

/** `started`: the test files that started the app on the database; null when that is not asked. */
export function judge(report: Report, code: number | null, appDir: string, started: string[] | null): ProofResult {
  const files = report.testResults ?? [];
  const cases = files.flatMap((f) => f.assertionResults ?? []);
  const tests = cases.filter((c) => c.status === 'passed').length;
  const answer = (verdict: Verdict, say: string): ProofResult => ({ verdict, say: redact(say), tests });
  const broken = files.find((f) => !f.assertionResults?.length && f.message);
  if (broken) return answer('fail', `${relative(appDir, broken.name)} cannot be loaded: ${broken.message!.slice(0, 600)}`);
  const failed = cases.filter((c) => c.status === 'failed');
  if (failed.length) return answer('fail', `${failed.length} of ${cases.length} failed, first "${failed[0]!.fullName}": ${(failed[0]!.failureMessages?.[0] ?? '').slice(0, 600)}`);
  if (!cases.length) return answer('did-not-run', 'No test was found.');
  if (tests < cases.length) return answer('did-not-run', `${cases.length - tests} of ${cases.length} tests were skipped.`);
  // a failed hook leaves every case unharmed and the run failed
  if (code !== 0) return answer('fail', `The run ended with code ${code}: ${files.map((f) => f.message ?? '').join(' ').trim().slice(0, 600)}`);
  const elsewhere = started && files.find((f) => !started.includes(f.name));
  if (elsewhere) return answer('did-not-run', `${relative(appDir, elsewhere.name)} did not start the app on the database.`);
  return answer('pass', `${tests} tests passed.`);
}
