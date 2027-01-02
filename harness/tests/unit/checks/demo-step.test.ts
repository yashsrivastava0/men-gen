/** The demo rows of a worker are loaded by the app's own program in the box; this step reads what it says. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { demoRows } from '../../../src/checks/steps/demo.ts';
import type { Processes } from '../../../src/contracts/index.ts';

let app = '';
beforeEach(async () => {
  app = await mkdtemp(join(tmpdir(), 'mde-demo-step-'));
  await mkdir(join(app, 'runtime/server'), { recursive: true });
  await writeFile(join(app, 'runtime/server/demo-check.ts'), '');
});
afterEach(() => rm(app, { recursive: true, force: true }));

const says = (stdout: string, more = {}): Processes => ({ run: async () => ({ code: 0, stdout, stderr: '', timedOut: false, ms: 1, ...more }) }) as unknown as Processes;
const never = { run: async () => { throw new Error('nothing was to be run'); } } as unknown as Processes;
const files = ['shared/demo/index.ts'];

it('each row that points at nothing is a problem of the demo file', async () => {
  const found = await demoRows({ appDir: app, files, processes: says('{"level":"warn"}\n{"problems":["one","two"]}\n') });
  expect('problems' in found && found.problems.map((p) => [p.check, p.file, p.message])).toEqual([['demo', files[0], 'one'], ['demo', files[0], 'two']]);
});

it('many problems are cut, and the last one says how many more there are', async () => {
  const found = await demoRows({ appDir: app, files, processes: says(JSON.stringify({ problems: Array.from({ length: 30 }, (_, i) => `row ${i}`) })) });
  expect('problems' in found && found.problems).toHaveLength(12);
  expect('problems' in found && found.problems.at(-1)!.message).toBe('row 11 And 18 more like these.');
});

it('a demo file that stops by itself is the worker\'s fault; no answer at all is not', async () => {
  const stopped = await demoRows({ appDir: app, files, processes: says('', { code: 1, stderr: '  TypeError: rows is not a function\n at x' }) });
  expect('problems' in stopped && stopped.problems[0]!.message).toBe('The demo rows cannot be loaded: TypeError: rows is not a function');
  expect(await demoRows({ appDir: app, files, processes: says('', { code: null }) })).toEqual({ why: 'the demo rows gave no answer (code null)' });
});

it('other files, and an app made before the program was there, run nothing', async () => {
  expect(await demoRows({ appDir: app, files: ['shared/rules/a.ts'], processes: never })).toEqual({ problems: [] });
  await rm(join(app, 'runtime'), { recursive: true });
  expect(await demoRows({ appDir: app, files, processes: never })).toEqual({ problems: [] });
});
