import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Processes } from '../../../src/contracts/index.ts';
import { unitTests } from '../../../src/checks/steps/unit.ts';

/** A runner that, like Vitest 5, puts its answer in the file it was given and nothing on its output. */
const runner = (answer: string | null): Processes => ({
  run: async (cmd: string[]) => {
    const report = cmd.find((a) => a.startsWith('--outputFile='))!.slice('--outputFile='.length);
    if (answer !== null) await writeFile(report, answer);
    return { code: 0, stdout: '', stderr: '', timedOut: false };
  },
}) as unknown as Processes;

describe('the unit step of the check (design 7.3, step 7)', () => {
  it('reads the answer from the report file, and never the answer of an earlier run', async () => {
    const appDir = await mkdtemp(join(tmpdir(), 'unit-step-'));
    for (const file of ['tests/rules/a.test.ts', 'node_modules/.bin/vitest']) {
      await mkdir(dirname(join(appDir, file)), { recursive: true });
      await writeFile(join(appDir, file), '');
    }
    const report = JSON.stringify({ testResults: [{ name: join(appDir, 'tests/rules/a.test.ts'), status: 'passed', assertionResults: [{ status: 'passed', fullName: 'a rule holds' }] }] });
    const o = { appDir, live: appDir, files: ['shared/rules/a.ts'], writesTests: false, isStub: () => false };
    expect(await unitTests({ ...o, processes: runner(report) })).toEqual({ problems: [], waiting: 0, ran: 1 });
    expect(await unitTests({ ...o, processes: runner(null) })).toEqual({ why: 'vitest ended without an answer (code 0)' });
  });

  it('a failing test of a call whose handler is still the stub waits; the same failure counts once it is written', async () => {
    const appDir = await mkdtemp(join(tmpdir(), 'unit-step-'));
    for (const [file, text] of [['tests/calls/auth/a.test.ts', ''], ['shared/calls/auth/signOut.ts', 'STUB'], ['node_modules/.bin/vitest', '']] as const) {
      await mkdir(dirname(join(appDir, file)), { recursive: true });
      await writeFile(join(appDir, file), text);
    }
    const report = JSON.stringify({ testResults: [{ name: join(appDir, 'tests/calls/auth/a.test.ts'), status: 'failed', assertionResults: [{ status: 'failed', fullName: 'signs out', failureMessages: ["expected 'failed' to be ''"] }] }] });
    const o = { appDir, live: appDir, files: ['shared/calls/auth/signOut.ts'], writesTests: false, isStub: (text: string) => text === 'STUB', processes: runner(report) };
    expect(await unitTests(o)).toEqual({ problems: [], waiting: 1, ran: 0 });
    await writeFile(join(appDir, 'shared/calls/auth/signOut.ts'), 'written');
    expect(await unitTests(o)).toMatchObject({ waiting: 0, ran: 1, problems: [{ check: 'unit' }] });
  });
});
