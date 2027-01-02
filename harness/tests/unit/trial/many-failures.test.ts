/** A run in which much fails ends soon, and says the same: no rerun of everything, no full wait for each, two servers for a long one. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdir, mkdtemp, realpath, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import type { AppModel, RunningApp } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths, systemClock } from '../../../src/core/index.ts';
import { BrowserHouse } from '../../../src/trial/browser.ts';
import { joinReruns, readReport } from '../../../src/trial/report.ts';
import { createRunTests } from '../../../src/trial/run-tests.ts';
import { textOf } from '../../../src/trial/try.ts';
import { testProcesses } from './fixture.ts';

const browsers = new BrowserHouse(testProcesses);
const ends: (() => void)[] = [];
afterAll(async () => { ends.forEach((end) => end()); await browsers.close(); });

async function server(): Promise<RunningApp> {
  const s = createServer((_, r) => { r.setHeader('content-type', 'text/html'); r.end('<p data-testid="here">here</p>'); });
  await new Promise<void>((done) => s.listen(0, '127.0.0.1', done));
  ends.push(() => { s.closeAllConnections(); s.close(); });
  return { url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, errors: () => [], stop: async () => {} } as unknown as RunningApp;
}

/** Runs one screen's spec for real; each test notes the server it got and how long it took. */
async function play(body: string, max = 1) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'many-')));
  const app = join(root, 'app');
  await mkdir(join(app, 'tests/SCR-001'), { recursive: true });
  await mkdir(join(app, 'node_modules'), { recursive: true });
  await symlink(join(HARNESS_ROOT, 'node_modules/playwright'), join(app, 'node_modules/playwright'));
  await writeFile(join(app, 'tests/SCR-001/screen.spec.ts'), `import { test, expect } from 'playwright/test';\nimport { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const log = ${JSON.stringify(join(root, 'log'))};
test.beforeEach(async ({ page }, info) => { appendFileSync(log, info.title + ' ' + process.env.MDE_URL + '\\n'); await page.goto('/'); });\n${body}`);
  const first = await server();
  const config = { settings: { trials: { max }, tests: { reruns: 1 } } } as never;
  const runTests = createRunTests({ paths: buildPaths(root, 'demo'), processes: testProcesses, clock: systemClock, workspace: { linkLibraries: async () => {} }, checks: { typedSpec: () => '' }, config,
    state: { log: () => {}, emit: () => {} } as never }, browsers, () => server);
  const run = await runTests(first, { appDir: app, testsDir: app, screens: ['SCR-001'], typed: false, model: { screens: { 'SCR-001': {} }, removed: [], journeys: {} } as unknown as AppModel });
  const { readFile } = await import('node:fs/promises');
  return { run, log: (await readFile(join(root, 'log'), 'utf8')).trim().split('\n').map((l) => l.split(' ')) };
}
const missing = (n: number) => Array.from({ length: n }, (_, i) => `test('T-${i + 1} wants what is not there', async ({ page }) => { await expect(page.getByTestId('none')).toBeVisible(); });`).join('\n');

test('when many fail none is run again, and after three long waits the rest waits briefly', { timeout: 90_000 }, async () => {
  const { run, log } = await play(`${missing(5)}\ntest('T-9 is fine', async ({ page }) => { await expect(page.getByTestId('here')).toBeVisible(); });
test('T-10 pays once @money', async () => { const seen = log + '-paid'; if (!existsSync(seen)) { writeFileSync(seen, ''); throw new Error('paid twice'); } });`);
  expect(log.map((l) => l[0])).toEqual(['T-1', 'T-2', 'T-3', 'T-4', 'T-5', 'T-9', 'T-10', 'T-10']); // each once, but for the one that guards money
  expect(run.results.map((r) => r.verdict)).toEqual(['fail', 'fail', 'fail', 'fail', 'fail', 'pass', 'fail']);
  expect(run.results[6]).toMatchObject({ unsteady: true, guards: ['money'] });
  expect(run.results[4]!.message).toBe(run.results[0]!.message); // said as before
  expect(run.results.slice(0, 3).every((r) => r.ms >= 5000)).toBe(true);
  expect(run.results.slice(3, 5).every((r) => r.ms < 5000)).toBe(true);
});

test('a few failures are tried once more, in full: unsteady or broken', { timeout: 90_000 }, async () => {
  const { run, log } = await play(`test('T-1 is fine', async () => {});
test('T-2 is broken', async () => { expect(1).toBe(2); });
test('T-3 comes and goes', async () => { const seen = log + '-seen'; if (!existsSync(seen)) { writeFileSync(seen, ''); throw new Error('first time'); } });`);
  expect(log.map((l) => l[0])).toEqual(['T-1', 'T-2', 'T-3', 'T-2', 'T-3']);
  expect(run.results.map((r) => [r.id, r.verdict, r.unsteady])).toEqual([['T-1', 'pass', false], ['T-2', 'fail', false], ['T-3', 'fail', true]]);
  expect(run.results[2]!.message).toContain('first time');
});

test('a long run of one screen uses a second server when one may stand, each test on one of them', { timeout: 90_000 }, async () => {
  const body = Array.from({ length: 10 }, (_, i) => `test('T-${i + 1} is fine', async ({ page }) => { await page.waitForTimeout(200); await expect(page.getByTestId('here')).toBeVisible(); });`).join('\n');
  const { run, log } = await play(body, 2);
  expect([run.verdict, run.results.length, log.length]).toEqual(['pass', 10, 10]);
  expect(new Set(log.map((l) => l.at(-1))).size).toBe(2);
});

test('a second run never turns a failure into a pass', () => {
  const report = (status: string) => ({ suites: [{ title: 'a.spec.ts', file: 'a.spec.ts', specs: [{ id: 'x', title: 'T-1 a', tests: [{ status, results: [{ status: status === 'expected' ? 'passed' : 'failed', error: { message: 'no' } }] }] }] }] });
  const after = (again: string) => readReport(joinReruns(report('unexpected'), report(again)), [], []).results[0]!;
  expect([after('unexpected').verdict, after('unexpected').unsteady]).toEqual(['fail', false]);
  expect([after('expected').verdict, after('expected').unsteady]).toEqual(['fail', true]);
  expect(readReport(joinReruns(report('expected'), report('unexpected')), [], []).results[0]!.verdict).toBe('pass'); // it was never asked again
});

test('the text of a try says one cause once, under every test that met it', () => {
  const result = (id: string, message: string) => ({ id, title: id, screen: 'SCR-001', verdict: 'fail' as const, unsteady: false, ms: 1, message, book_lines: [], guards: [] });
  const lines = textOf('fail', [], { verdict: 'fail', results: [result('T-1', 'SCR-001 is not there'), result('T-2', 'a wrong price'), result('T-3', 'SCR-001 is not there')], console: [] }).split('\n');
  expect(lines.slice(1)).toEqual(['FAIL T-1 "T-1"', 'FAIL T-3 "T-3"', '  all 2 for the same reason:', '  SCR-001 is not there', 'FAIL T-2 "T-2"', '  a wrong price', 'console: none']);
});
