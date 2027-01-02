/** The unit test step (design 7.3, step 7) reads each tool's answer from the report file it names: Vitest 5 writes there, not to the output. */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { unitTests } from '../../../src/checks/steps/unit.ts';
import type { Processes } from '../../../src/contracts/index.ts';

let app = '';
const RULE_TEST = 'tests/rules/RUL-001.test.ts';

async function put(file: string, text: string): Promise<void> {
  await mkdir(dirname(join(app, file)), { recursive: true });
  await writeFile(join(app, file), text);
}

beforeEach(async () => {
  app = await mkdtemp(join(tmpdir(), 'mde-unit-step-'));
  await put(RULE_TEST, `// ${app}\n`); // its own text: an answer is kept by what the test ran against
  await put('node_modules/.bin/vitest', '');
});
afterEach(() => rm(app, { recursive: true, force: true }));

const answer = (status: string, file = RULE_TEST) => JSON.stringify({ testResults: [{ name: join(app, file), status, assertionResults: [{ status, fullName: 'the rule holds', failureMessages: status === 'failed' ? ['expected 1 to be 2'] : [] }] }] });

/** A runner that answers as Vitest 5 does: the report goes to the file named in the call, and words go to the output. */
function runner(report: string | null): Processes {
  return {
    run: async (cmd: string[]) => {
      const file = cmd.find((a) => a.startsWith('--outputFile='))?.slice('--outputFile='.length);
      if (file && report !== null) await writeFile(file, report);
      return { code: 0, stdout: file ? `JSON report written to ${file}\n` : '', stderr: '', timedOut: false, ms: 1 };
    },
  } as unknown as Processes;
}

const run = (processes: Processes, files = ['shared/rules/one.ts'], isStub: (text: string) => boolean = () => false) =>
  unitTests({ appDir: app, live: app, files, writesTests: false, isStub, processes });

describe('the unit test step', () => {
  it('reads the report file, not the output', async () => {
    expect(await run(runner(answer('passed')))).toEqual({ problems: [], waiting: 0, ran: 1 });
  });

  it('says first that a test stopped before any call: then the handler is not at fault', async () => {
    const both = JSON.stringify({ testResults: [{ name: join(app, RULE_TEST), status: 'failed', assertionResults: [{ status: 'failed', fullName: 'cancels', failureMessages: ['expected null not to be null', 'Error: error no_call: no handler can make it pass. Use startCalls({ base, now, rows }).\n    at x'] }] }] });
    const got = await run(runner(both));
    expect('problems' in got && got.problems[0]!.message).toBe('cancels: error no_call: no handler can make it pass. Use startCalls({ base, now, rows }). It said: expected null not to be null');
  });

  it('a copy with no tests borrows those in reach from live, runs them and removes them again', async () => {
    const part = 'tests/generated/kit/Card.unit.test.tsx';
    await put(part, '// a test\n');
    await put('tests/generated/safe-area.js', '// set-up the tool names\n');
    await put('tests/SCR-001/screen.spec.ts', '// a screen test\n');
    const copy = await mkdtemp(join(tmpdir(), 'mde-unit-copy-'));
    await mkdir(join(copy, 'node_modules/.bin'), { recursive: true });
    await writeFile(join(copy, 'node_modules/.bin/jest'), '');
    let held: string[] = [];
    const seeing = { run: async (cmd: string[]) => {
      held = cmd.filter((a) => a.endsWith('.tsx'));
      await readFile(join(copy, 'tests/generated/safe-area.js')); // there while the tool runs
      const out = cmd.find((a) => a.startsWith('--outputFile='))!.slice('--outputFile='.length);
      await writeFile(out, JSON.stringify({ testResults: [{ name: join(copy, part), status: 'passed', assertionResults: [{ status: 'passed', fullName: 'draws' }] }] }));
      return { code: 0, stdout: '', stderr: '', timedOut: false, ms: 1 };
    } } as unknown as Processes;
    expect(await unitTests({ appDir: copy, live: app, files: ['frontend/kit/Card.tsx'], writesTests: false, isStub: () => false, processes: seeing })).toEqual({ problems: [], waiting: 0, ran: 1 });
    expect(held).toEqual([part]);
    await expect(readFile(join(copy, part))).rejects.toThrow();
    await expect(readFile(join(copy, 'tests/SCR-001/screen.spec.ts'))).rejects.toThrow();
    await rm(copy, { recursive: true, force: true });
  });

  it('asks Jest for a report file too', async () => {
    const part = 'tests/generated/kit/Card.unit.test.tsx';
    await put(part, '// a test\n');
    await put('node_modules/.bin/jest', '');
    expect(await run(runner(answer('passed', part)), ['frontend/kit/Card.tsx'])).toEqual({ problems: [], waiting: 0, ran: 1 });
  });

  it('does not run component tests again on the same inputs, and does after any of them changes', async () => {
    const part = 'tests/generated/kit/Card.unit.test.tsx';
    await put(part, `// ${app}\n`); // its own text, so no other test's answer counts for it
    await put('node_modules/.bin/jest', '');
    let runs = 0;
    let status = 'failed';
    const counting = { run: async (cmd: string[]) => { runs += 1; return runner(answer(status, part)).run(cmd, {} as never); } } as unknown as Processes;
    const once = () => run(counting, ['frontend/kit/Card.tsx']);
    await once();
    await once();
    expect(runs).toBe(2); // a failure is tried every time
    status = 'passed';
    await once();
    expect(await once()).toEqual({ problems: [], waiting: 0, ran: 1 });
    expect(runs).toBe(3);
    await put('frontend/screens/SCR-001/Screen.tsx', '// no input of a component test\n');
    await once();
    expect(runs).toBe(3);
    await put('shared/generated/kit/Card.tsx', '// the part itself\n');
    await once();
    expect(runs).toBe(4);
  });

  it('one file tests all parts: only the written ones asked about are run and counted', async () => {
    const test = 'tests/generated/kit/kit.unit.test.tsx';
    await put(test, `// ${app}\ndescribe("kit Card", () => {});\ndescribe("kit CardRow", () => {});\ndescribe("kit Chip", () => {});\n`);
    await put('node_modules/.bin/jest', '');
    await put('frontend/kit/Chip.tsx', 'STUB');
    let asked: string[] = [];
    const row = (fullName: string, status: string) => ({ status, fullName, failureMessages: status === 'failed' ? ['it broke'] : [] });
    const report = JSON.stringify({ testResults: [{ name: join(app, test), status: 'failed', assertionResults: [row('kit Card draws: normal', 'failed'), row('kit CardRow draws: normal', 'pending'), row('kit Chip draws: normal', 'pending')] }] });
    const seeing = { run: async (cmd: string[]) => { asked = cmd; return runner(report).run(cmd, {} as never); } } as unknown as Processes;
    const result = await run(seeing, ['frontend/kit/Card.tsx', 'frontend/kit/Chip.tsx', 'frontend/kit/colours.ts'], (text) => text === 'STUB');
    expect(asked[asked.indexOf('--testNamePattern') + 1]).toBe('^kit (Card) ');
    expect(result).toMatchObject({ waiting: 1, ran: 1, problems: [{ file: test, symbol: 'kit Card draws: normal' }] });
  });

  it('a part that is still the empty start waits without a run of the tool', async () => {
    await put('tests/generated/kit/Card.unit.test.tsx', '// a test\n');
    await put('frontend/kit/Card.tsx', 'STUB');
    const never = { run: async () => { throw new Error('the tool ran'); } } as unknown as Processes;
    expect(await run(never, ['frontend/kit/Card.tsx'], (text) => text === 'STUB')).toEqual({ problems: [], waiting: 1, ran: 0 });
  });

  it('a new call does not run the component tests again, and a new screen not the tests of rules', async () => {
    const part = 'tests/generated/kit/Card.unit.test.tsx';
    await put(part, `// ${app} calls\n`);
    await put(RULE_TEST, `// ${app} rules\n`);
    await put('node_modules/.bin/jest', '');
    const ran: string[] = [];
    const counting = { run: async (cmd: string[]) => {
      const tool = cmd[0]!.split('/').at(-1)!;
      ran.push(tool);
      return runner(answer('passed', tool === 'jest' ? part : RULE_TEST)).run(cmd, {} as never);
    } } as unknown as Processes;
    const both = () => run(counting, ['frontend/kit/Card.tsx', 'shared/rules/one.ts']);
    await both();
    await put('shared/calls/orders/place.ts', '// a call\n');
    await both();
    expect(ran).toEqual(['jest', 'vitest', 'vitest']);
    await put('frontend/screens/SCR-001/Screen.tsx', '// a screen\n');
    await both();
    expect(ran).toHaveLength(3);
  });

  it('gives a failed test as a problem', async () => {
    const result = await run(runner(answer('failed')));
    expect(result).toMatchObject({ ran: 1, problems: [{ file: RULE_TEST }] });
  });

  it('never reads the report of an earlier run: no new report is no answer', async () => {
    await put('.out/unit-vitest.json', answer('passed'));
    expect(await run(runner(null))).toEqual({ why: 'vitest ended without an answer (code 0)' });
  });

  it('a failing test of a call whose handler is still the stub waits; the same failure counts once it is written', async () => {
    const test = 'tests/calls/auth/a.test.ts';
    await put(test, '// a test\n');
    await put('shared/calls/auth/signOut.ts', 'STUB');
    const call = () => run(runner(answer('failed', test)), ['shared/calls/auth/signOut.ts'], (text) => text === 'STUB');
    expect(await call()).toEqual({ problems: [], waiting: 1, ran: 0 });
    await put('shared/calls/auth/signOut.ts', 'written');
    expect(await call()).toMatchObject({ waiting: 0, ran: 1, problems: [{ check: 'unit' }] });
  });

  it('it waits too for an unwritten call of another area that its tests sign in through', async () => {
    const test = 'tests/calls/machines/a.test.ts';
    await put(test, "await world.call('signInWithCode', { code });\n");
    await put('shared/calls/machines/blockMachine.ts', 'written');
    await put('shared/calls/auth/signInWithCode.ts', 'STUB');
    await put('shared/calls/house/getHouse.ts', 'STUB');
    const call = () => run(runner(answer('failed', test)), ['shared/calls/machines/blockMachine.ts'], (text) => text === 'STUB');
    expect(await call()).toEqual({ problems: [], waiting: 1, ran: 0 });
    await put('shared/calls/auth/signInWithCode.ts', 'written'); // getHouse is still empty, but no test here asks for it
    expect(await call()).toMatchObject({ waiting: 0, ran: 1, problems: [{ check: 'unit' }] });
  });
});
