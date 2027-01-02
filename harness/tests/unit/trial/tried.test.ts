/** What `try` proved is not proved again by the gate, and only on the very same content. */
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { fixture } from './fixture.ts';

const HEAD = `const { test, expect } = require('${join(HARNESS_ROOT, 'node_modules/playwright/test')}');\n`;
const TYPED = `${HEAD}test('TC-01 SCR-001 opens', () => { expect(process.env.NEVER).toBeUndefined(); });\n`;

test('the checks made by code are taken over on the same content; the written tests run, and any change runs all', { timeout: 110_000 }, async () => {
  const f = await fixture(TYPED);
  const screen = join(f.app, 'frontend/screens/SCR-001/Screen.tsx');
  await f.put(screen, 'one');
  await f.put(join(f.tests, 'SCR-001/screen.spec.ts'), `${HEAD}test('SCR-001.t1 opens', () => {});\n`);
  const ids = async (tried: boolean) => {
    const built = await f.trials.buildWeb(f.app);
    if (!built.ok) throw new Error('not built');
    const running = await f.trials.serve(built.app, { mode: 'test', dataDir: join(f.paths.trial, 'd') });
    try {
      const run = await f.trials.runTests(running, { appDir: f.app, testsDir: f.tests, screens: ['SCR-001'], typed: true, tried, model: f.model });
      expect(run.verdict).toBe('pass');
      return run.results.map((r) => r.id).sort();
    } finally {
      await running.stop();
    }
  };
  try {
    const taken = () => f.logged.filter((l) => l['step'] === 'taken over').length;
    await ids(true);
    expect(taken()).toBe(0); // nobody tried it yet

    const tried = await f.trials.try({ task: f.task, testsDir: f.tests, model: f.model, tests: 'all' });
    expect(tried.verdict, tried.text).toBe('pass');
    expect(await ids(true)).toEqual(['SCR-001.t1', 'TC-01']); // nothing is missing from the answer
    expect(taken()).toBe(1);
    await ids(false); // who does not ask for it gets the real run
    expect(taken()).toBe(1);

    await f.put(join(f.app, 'frontend/screens/SCR-009/Screen.tsx'), 'the screen of somebody else');
    await ids(true);
    expect(taken()).toBe(2);
    await f.put(join(f.app, 'frontend/kit/Button.tsx'), 'a part every screen uses');
    await ids(true);
    await f.put(join(f.tests, 'SCR-001/states/second.json'), '{}');
    await ids(true);
    expect(taken()).toBe(2);
  } finally {
    await f.trials.closeAll();
  }
});

test('a try that did not pass leaves nothing to take over', { timeout: 60_000 }, async () => {
  const f = await fixture(`${TYPED}test('TC-02 SCR-001 fails', () => { expect(1).toBe(2); });\n`);
  try {
    expect((await f.trials.try({ task: f.task, testsDir: f.tests, model: f.model, tests: 'all' })).verdict).toBe('fail');
    const built = await f.trials.buildWeb(f.app);
    if (!built.ok) throw new Error('not built');
    const running = await f.trials.serve(built.app, { mode: 'test', dataDir: join(f.paths.trial, 'd') });
    const run = await f.trials.runTests(running, { appDir: f.app, testsDir: f.tests, screens: ['SCR-001'], typed: true, tried: true, model: f.model });
    await running.stop();
    expect(run.verdict).toBe('fail');
    expect(f.logged.filter((l) => l['step'] === 'taken over')).toEqual([]);
  } finally {
    await f.trials.closeAll();
  }
});
