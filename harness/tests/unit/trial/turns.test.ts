/** Each test loads its own data into the server it talks to: runs against one server must not overlap. */
import { cp, mkdir, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { AppModel, Processes } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, systemClock } from '../../../src/core/index.ts';
import { createTrials } from '../../../src/trial/index.ts';
import { createRunTests } from '../../../src/trial/run-tests.ts';
import { fixture, testProcesses } from './fixture.ts';

test('two runs against one app server take turns, and one that fails does not stop the next', async () => {
  const f = await fixture();
  await mkdir(join(f.app, 'tests/SCR-001'), { recursive: true });
  await cp(join(HARNESS_ROOT, 'tests/unit/trial/fixture.ts'), join(f.app, 'tests/SCR-001/screen.spec.ts'));
  await mkdir(join(f.app, 'node_modules/@playwright'), { recursive: true });
  await symlink(join(HARNESS_ROOT, 'template/node_modules/@playwright/test'), join(f.app, 'node_modules/@playwright/test'));
  let now = 0;
  let most = 0;
  let runs = 0;
  const processes: Processes = {
    ...testProcesses,
    run: async () => {
      now += 1;
      most = Math.max(most, now);
      await new Promise((resolve) => setTimeout(resolve, 100));
      now -= 1;
      if ((runs += 1) === 1) throw new Error('the runner broke');
      return { code: 1, stdout: '', stderr: '', timedOut: false } as never;
    },
  };
  const trials = createTrials({
    paths: f.paths, processes, clock: systemClock, workspace: { linkLibraries: async () => undefined }, checks: { typedSpec: () => '' },
    config: { settings: { trials: { max: 1 }, tests: { reruns: 0 }, pictures: { max_side_px: 700 } } } as never,
    state: { emit: () => undefined, log: () => undefined, build: () => ({ app_version: 'v1' }) as never, saveFault: async () => undefined },
  });
  const running = { url: 'http://127.0.0.1:1', mode: 'test', errors: () => [], stop: async () => {} } as never;
  const model = { screens: { 'SCR-001': {} }, removed: [], journeys: {} } as unknown as AppModel;
  const run = () => trials.runTests(running, { appDir: f.app, testsDir: join(f.app, 'tests'), screens: ['SCR-001'], typed: false, model });
  const results = await Promise.allSettled([run(), run(), run()]);
  await trials.closeAll();
  expect(most).toBe(1);
  expect(results.map((r) => r.status)).toEqual(['rejected', 'fulfilled', 'fulfilled']);
});

test('a server the trials started gets a twin with its own data, so its runs go side by side, long ones in parts', async () => {
  const f = await fixture();
  for (const screen of ['SCR-001', 'SCR-002']) {
    await mkdir(join(f.app, 'tests', screen), { recursive: true });
    await cp(join(HARNESS_ROOT, 'tests/unit/trial/fixture.ts'), join(f.app, 'tests', screen, 'screen.spec.ts'));
  }
  await mkdir(join(f.app, 'node_modules/@playwright'), { recursive: true });
  await symlink(join(HARNESS_ROOT, 'template/node_modules/@playwright/test'), join(f.app, 'node_modules/@playwright/test'));
  let now = 0;
  let most = 0;
  const servers = new Set<string>();
  const processes: Processes = {
    ...testProcesses,
    run: async (cmd, o) => {
      if (!cmd.includes('test')) return testProcesses.run(cmd, o); // the web build
      servers.add(o.env!['MDE_URL']!);
      most = Math.max(most, (now += 1));
      // a run is held until the other is there too: on a busy machine the second server starts after a short run has ended
      for (const until = Date.now() + 10_000; most < 2 && Date.now() < until;) await new Promise((resolve) => setTimeout(resolve, 20));
      await new Promise((resolve) => setTimeout(resolve, 150));
      now -= 1;
      return { code: 1, stdout: '', stderr: '', timedOut: false } as never;
    },
  };
  const trials = createTrials({
    paths: f.paths, processes, clock: systemClock, workspace: { linkLibraries: async () => undefined }, checks: { typedSpec: () => '' },
    config: { settings: { trials: { max: 2 }, tests: { reruns: 0 }, pictures: { max_side_px: 700 } } } as never,
    state: { emit: () => undefined, log: () => undefined, build: () => ({ app_version: 'v1' }) as never, saveFault: async () => undefined },
  });
  const built = await trials.buildWeb(f.app);
  if (!built.ok) throw new Error('no build');
  const app = await trials.serve(built.app, { mode: 'test', dataDir: join(f.paths.trial, 'side', 'data') });
  const same = { mode: 'test', dataDir: join(f.paths.trial, 'side', 'data') } as const;
  await expect(trials.serve(built.app, same)).rejects.toThrow('Another test server of this build already works in'); // in a box the lock of the store does not see the other one
  const model = { screens: { 'SCR-001': {}, 'SCR-002': {} }, removed: [], journeys: {} } as unknown as AppModel;
  const run = (screens?: string[]) => trials.runTests(app, { appDir: f.app, testsDir: join(f.app, 'tests'), ...(screens ? { screens } : {}), typed: false, model });
  await Promise.all([run(['SCR-001']), run(['SCR-002']), run(['SCR-001'])]);
  expect([most, servers.size]).toEqual([2, 2]);
  most = 0;
  const all = await run(); // one call for every screen is split over the two servers
  expect(most).toBe(2);
  expect([all.verdict, all.results.length]).toEqual(['did-not-run', 2]); // the fake runner writes no report: one line for each part
  await app.stop();
  for (const url of servers) await expect(fetch(`${url}/_health`)).rejects.toThrow();
  await (await trials.serve(built.app, same)).stop(); // free again
}, 90_000);

test('when the twin does not start, every run that waited for it takes its turn on the app itself', async () => {
  const f = await fixture();
  await mkdir(join(f.app, 'tests/SCR-001'), { recursive: true });
  await cp(join(HARNESS_ROOT, 'tests/unit/trial/fixture.ts'), join(f.app, 'tests/SCR-001/screen.spec.ts'));
  await mkdir(join(f.app, 'node_modules/@playwright'), { recursive: true });
  await symlink(join(HARNESS_ROOT, 'template/node_modules/@playwright/test'), join(f.app, 'node_modules/@playwright/test'));
  let now = 0;
  let most = 0;
  const processes: Processes = {
    ...testProcesses,
    run: async () => {
      most = Math.max(most, (now += 1));
      await new Promise((resolve) => setTimeout(resolve, 50));
      now -= 1;
      return { code: 1, stdout: '', stderr: '', timedOut: false } as never;
    },
  };
  let asked = 0;
  const running = { url: 'http://127.0.0.1:1', errors: () => [], stop: async () => {} } as never;
  const runTests = createRunTests({
    paths: f.paths, processes, clock: systemClock, workspace: { linkLibraries: async () => undefined }, checks: { typedSpec: () => '' },
    config: { settings: { trials: { max: 2 }, tests: { reruns: 0 }, pictures: { max_side_px: 700 } } } as never,
    state: { log: () => undefined } as never,
  }, { lend: async () => ({ endpoint: 'ws://127.0.0.1:1', stop: async () => undefined }) } as never, () => async () => {
    asked += 1;
    if (asked > 20) return running; // asked again and again is the fault: end it here so the test fails instead of hanging
    throw new Error('no room');
  });
  const model = { screens: { 'SCR-001': {} }, removed: [], journeys: {} } as unknown as AppModel;
  const run = () => runTests(running, { appDir: f.app, testsDir: join(f.app, 'tests'), screens: ['SCR-001'], typed: false, model });
  const results = await Promise.all([run(), run(), run(), run(), run()]);
  expect([results.length, most, asked]).toEqual([5, 1, 1]);
});
