/** Each test loads its own data into the server it talks to: runs against one server must not overlap. */
import { cp, mkdir, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { AppModel, Processes } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, systemClock } from '../../../src/core/index.ts';
import { createTrials } from '../../../src/trial/index.ts';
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
