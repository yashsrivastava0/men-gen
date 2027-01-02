import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { fixture } from './fixture.ts';

test('start test: values from rows, a noisy console, a blank page and a circle are found', { timeout: 50_000 }, async () => {
  const f = await fixture();
  const built = await f.trials.buildWeb(f.app);
  if (!built.ok) throw new Error('no build');
  const app = await f.trials.serve(built.app, { mode: 'test', dataDir: join(f.paths.data, 't') });
  try {
    const found = (await f.trials.startTest(app, f.model)).map((p) => `${p.screen} ${p.message}`);
    expect(found.filter((l) => /SCR-00[12]/.test(l))).toEqual([]);
    expect(found).toContain('SCR-003 console: boom at start');
    expect(found.join('\n')).toMatch(/SCR-004 the page is blank/);
    expect(found.join('\n')).toMatch(/SCR-005 the app jumps in a circle/);
    expect(await f.trials.startTest(app, f.model, ['/__kit'])).toEqual([]);
  } finally {
    await f.trials.closeAll();
  }
});

test('look, tap and logs on one slot', { timeout: 50_000 }, async () => {
  const f = await fixture();
  try {
    const at = { task: f.task, model: f.model, testsDir: f.tests };
    const seen = await f.trials.look({ ...at, screen: 'SCR-001', device: 'web-small' });
    expect(seen.text).toMatch(/^look: SCR-001, state typical, web-small/);
    expect(seen.text).toContain('SCR-001.title "Hello"');
    expect(seen.text).toContain('SCR-001.late "Getting the list"'); // what stands in after 300 ms is in the picture, although the clock stands still
    expect(seen.text).toContain('SCR-001.add button "Add"'); // the words on it: a button's `value` is empty
    expect(seen.text).toContain('word broken over two lines in SCR-001.narrow: "Collected" has too little room');
    expect(seen.text).toContain('SCR-001.row "A row"'); // a list item's `value` is a number
    expect(seen.text).toContain('small target SCR-001.tiny (20 by 20)');
    expect(seen.text).toMatch(/contrast 1\.\d in SCR-001\.pale/);
    expect(existsSync(join(f.paths.root, seen.shot ?? 'none'))).toBe(true);
    expect((await f.trials.look({ ...at, screen: 'SCR-001', device: 'web-small', state: 'nope' })).text).toMatch(/^error not_found: SCR-001 has no starting state 'nope'\. Use one of: typical/);
    expect((await f.trials.look({ ...at, screen: 'SCR-001', device: 'phone' })).text).toMatch(/^look: did-not-run/);
    // one element is measured only when it is asked for: its box and its own picture, or null when it is not there
    expect('element' in seen).toBe(false);
    const pointed = await f.trials.look({ ...at, screen: 'SCR-001', device: 'web-small', element: 'SCR-001.add' });
    expect(pointed.element).toMatchObject({ width: 120, height: 48 });
    expect(pointed.element!.picture.length).toBeGreaterThan(100);
    expect((await f.trials.look({ ...at, screen: 'SCR-001', device: 'web-small', element: 'SCR-001.none' })).element).toBeNull();
    expect((await f.trials.tap({ ...at, action: 'press', id: 'SCR-001.add' })).text).toContain('calls: addTask(a=1) ok');
    expect((await f.trials.tap({ ...at, action: 'press', id: 'SCR-001.dead' })).text).toContain('nothing changed');
    expect((await f.trials.tap({ ...at, action: 'press', id: 'SCR-001.none' })).text).toMatch(/^error not_found/);
    // the tap session holds the only slot: look by the same task must not wait for it
    expect((await f.trials.look({ ...at, screen: 'SCR-001', device: 'web-large' })).ok).toBe(true);
    expect(await f.trials.logs(f.task, { source: 'server' })).toContain('server: mode test');
  } finally {
    await f.trials.closeAll();
  }
});

test('real Playwright runs: pass, fail with both values, unsteady, and no tests', { timeout: 55_000 }, async () => {
  const f = await fixture(`import { test } from 'playwright/test';\ntest('SCR-001.add TC-05 sends once', async () => {});`);
  const head = `import { test, expect } from 'playwright/test';\nimport { existsSync, writeFileSync } from 'node:fs';\n`;
  await f.put(join(f.app, 'tests/SCR-001/screen.spec.ts'), `${head}
test('T-1 says hello', async ({ page }) => { await page.goto('/'); await expect(page.getByTestId('SCR-001.title')).toHaveText('Hello'); });
test('T-2 total @money', async () => { expect('22.00').toBe('23.50'); });`);
  await f.put(join(f.app, 'tests/SCR-002/screen.spec.ts'), `${head}
test('T-3 sometimes', async () => { const p = process.env.TMPDIR + '/seen'; if (!existsSync(p)) { writeFileSync(p, ''); throw new Error('first time'); } });`);
  const built = await f.trials.buildWeb(f.app);
  if (!built.ok) throw new Error('no build');
  const app = await f.trials.serve(built.app, { mode: 'test', dataDir: join(f.paths.data, 'r') });
  try {
    const run = await f.trials.runTests(app, { appDir: f.app, testsDir: f.app, screens: ['SCR-001', 'SCR-002'], typed: false, model: f.model });
    expect(run.results.map((r) => [r.id, r.screen, r.verdict, r.unsteady]), JSON.stringify(run)).toEqual([
      ['T-1', 'SCR-001', 'pass', false], ['T-2', 'SCR-001', 'fail', false], ['T-3', 'SCR-002', 'fail', true],
    ]);
    expect(run.results[1]).toMatchObject({ expected: '"23.50"', got: '"22.00"', guards: ['money'] });
    expect(run.verdict).toBe('fail');
    const typed = await f.trials.runTests(app, { appDir: f.app, testsDir: f.app, screens: ['SCR-001'], typed: true, model: f.model, only: ['TC-05'] });
    expect(typed.results.map((r) => [r.id, r.screen, r.verdict])).toEqual([['SCR-001.add', 'SCR-001', 'pass']]);
    expect((await f.trials.runTests(app, { appDir: f.app, testsDir: f.app, screens: ['SCR-003'], typed: false, model: f.model })).verdict).toBe('did-not-run');
  } finally {
    await f.trials.closeAll();
  }
});
