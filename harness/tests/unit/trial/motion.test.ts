/**
 * One journey of each group runs with motion on, and is recorded (design 7.10, decision B10): the real `runTests`, the
 * template's real test kit and a real browser, against the small fixture server.
 */
import { cp, mkdir, readFile, readdir, stat, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { AppModel } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { fixture } from './fixture.ts';

const TEMPLATE = join(HARNESS_ROOT, 'template');
/** Passes only when the browser does not ask for less motion. */
const spec = (journey: string) => `import { expect, test } from '../../../runtime/testing';
test('${journey} moves', async ({ world }) => {
  const phone = await world.phone(null);
  expect(await phone.page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
  await phone.page.evaluate(() => document.querySelector('h1')!.animate([{ opacity: 0 }, { opacity: 1 }], 400).finished);
});`;

/** The fixture app as the live app, with the test kit of the template and the two switches the kit needs. */
async function liveApp() {
  const f = await fixture();
  const live = f.paths.live;
  await cp(f.app, live, { recursive: true, verbatimSymlinks: true });
  await cp(join(TEMPLATE, 'runtime/testing'), join(live, 'runtime/testing'), { recursive: true });
  await cp(join(TEMPLATE, 'runtime/contract.ts'), join(live, 'runtime/contract.ts'));
  await cp(join(TEMPLATE, 'runtime/source-map.ts'), join(live, 'runtime/source-map.ts')); // the test kit reads the export's maps
  await mkdir(join(live, 'node_modules/@playwright'), { recursive: true });
  await symlink(join(TEMPLATE, 'node_modules/@playwright/test'), join(live, 'node_modules/@playwright/test'));
  const server = await readFile(join(live, 'runtime/server/main.ts'), 'utf8');
  await f.put(join(live, 'runtime/server/main.ts'), server.replace("if (u.pathname === '/_health')", "if (u.pathname === '/__test/clock') return json({ now: '2027-06-13T10:00:00Z' });\n  if (u.pathname === '/_health')"));
  const page = await readFile(join(live, 'page.html'), 'utf8');
  await f.put(join(live, 'page.html'), page.replace('window.__mde = {', 'window.__mde = { clock: { set() {}, hold() {}, release() {}, advance() {} },'));
  // three journeys over two groups: FLW-001 walks two screens of G1, FLW-002 one of them, FLW-003 the only screen of G2
  for (const journey of ['FLW-001', 'FLW-002', 'FLW-003']) await f.put(join(live, `tests/journeys/${journey}/walk.spec.ts`), spec(journey));
  const steps = (...screens: string[]) => ({ steps: screens.map((screen) => ({ screen })) });
  const model = {
    ...f.model,
    screens: { 'SCR-001': { group: 'G1' }, 'SCR-002': { group: 'G1' }, 'SCR-003': { group: 'G2' } },
    journeys: { 'FLW-001': steps('SCR-001', 'SCR-002'), 'FLW-002': steps('SCR-001'), 'FLW-003': steps('SCR-003') },
  } as unknown as AppModel;
  return { f, live, model, recordings: join(f.paths.shots, 'journeys') };
}

test('journeys: one of each group runs with motion on and is recorded; only the live app is recorded', { timeout: 120_000 }, async () => {
  const { f, live, model, recordings } = await liveApp();
  const built = await f.trials.buildWeb(live);
  if (!built.ok) throw new Error('no build');
  const app = await f.trials.serve(built.app, { mode: 'test', dataDir: join(f.paths.data, 'm') });
  const ask = { testsDir: join(live, 'tests'), journeys: ['FLW-001', 'FLW-002', 'FLW-003'], screens: [], typed: false, model, reruns: 0 };
  try {
    const run = await f.trials.runTests(app, { ...ask, appDir: live });
    const got = run.results.map((r) => [r.id, r.verdict]).sort();
    expect(got, JSON.stringify(run)).toEqual([['FLW-001', 'pass'], ['FLW-002', 'fail'], ['FLW-003', 'pass']]);

    const videos = (await readdir(recordings).catch(() => [] as string[])).sort();
    expect(videos.map((v) => v.split('.')[0])).toEqual(['FLW-001', 'FLW-003']);
    for (const video of videos) expect((await stat(join(recordings, video))).size, video).toBeGreaterThan(1000);
    expect(f.events).toContainEqual({ type: 'shot.taken', data: { path: `shots/journeys/${videos[0]}`, recording: true } });

    // a worker's copy (a `try`, the gate's red-first run) still moves, and leaves the recordings of live alone
    const before = await Promise.all(videos.map(async (v) => (await stat(join(recordings, v))).mtimeMs));
    const copy = join(f.paths.work, 'tsk_2');
    await cp(live, copy, { recursive: true, verbatimSymlinks: true });
    const again = await f.trials.runTests(app, { ...ask, appDir: copy, testsDir: join(copy, 'tests') });
    expect(again.results.map((r) => [r.id, r.verdict]).sort()).toEqual(got);
    expect(await Promise.all(videos.map(async (v) => (await stat(join(recordings, v))).mtimeMs))).toEqual(before);
  } finally {
    await app.stop();
    await f.trials.closeAll();
  }
});
