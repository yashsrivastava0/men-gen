/** A failed unit test is run again alone, not with the whole suite; one that then passes is unsteady, never a pass. */
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { RunOptions } from '../../../src/contracts/index.ts';
import { systemClock } from '../../../src/core/index.ts';
import type { TrialDeps } from '../../../src/trial/common.ts';
import { createRunUnits } from '../../../src/trial/units.ts';

it('runs only the failing file again', async () => {
  const app = await mkdtemp(join(tmpdir(), 'units-'));
  for (const name of ['good', 'shaky']) {
    await mkdir(join(app, 'tests/rules'), { recursive: true });
    await writeFile(join(app, `tests/rules/${name}.test.ts`), '');
  }
  const asked: string[][] = [];
  const run = async (cmd: string[], _o: RunOptions) => {
    const report = cmd.find((a) => a.startsWith('--outputFile='))!.slice('--outputFile='.length);
    const files = cmd.filter((a) => a.endsWith('.test.ts'));
    asked.push(files.map((f) => f.split('/').pop()!));
    const status = (file: string) => (file.includes('shaky') && asked.length === 1 ? 'failed' : 'passed');
    await writeFile(report, JSON.stringify({ testResults: files.map((name) => ({ name, assertionResults: [{ title: name, fullName: name, status: status(name) }] })) }));
    return { code: 0, stdout: '', stderr: '', timedOut: false, ms: 1 };
  };
  const deps = { processes: { run }, clock: systemClock, state: { log: () => undefined }, config: { settings: { tests: { reruns: 1 } } } } as unknown as TrialDeps;
  const result = await createRunUnits(deps)({ appDir: app, testsDir: app });
  expect(asked).toEqual([['good.test.ts', 'shaky.test.ts'], ['shaky.test.ts']]);
  expect(result.results.map((r) => [r.verdict, r.unsteady])).toEqual([['pass', false], ['fail', true]]);
});
