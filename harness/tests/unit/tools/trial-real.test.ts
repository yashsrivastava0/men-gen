/**
 * The tools `try`, `tap` and `logs` against the real trials: real child processes, a real server and a real browser.
 * Only the app is small (tests/unit/trial/fixture.ts).
 */
import { readFile, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { fixture } from '../trial/fixture.ts';
import { bench } from './bench.ts';

const closers: (() => Promise<void>)[] = [];
afterEach(async () => { for (const close of closers.splice(0)) await close(); });

/** The fixture app as the copy of a fixer. Its server also prints one line of the app, as the real server does for POST /_log. */
async function worker() {
  const f = await fixture('', true);
  closers.push(() => f.trials.closeAll());
  const change = async (file: string, from: string, to: string) => {
    const text = await readFile(join(f.app, file), 'utf8');
    expect(text).toContain(from);
    await f.put(join(f.app, file), text.replace(from, to));
  };
  await change('runtime/server/main.ts', "calls.push({ call: 'addTask'", `console.log(JSON.stringify({ level: 'info', source: 'app', event: 'added' })); calls.push({ call: 'addTask'`);
  const b = await bench({
    role: { name: 'fixer', tools: ['try', 'tap', 'logs'] },
    task: { copy: f.app, screen: 'SCR-001' },
    deps: { paths: f.paths, trials: f.trials, models: { load: async () => f.model }, checks: { quick: async () => [] } },
  });
  return { f, change, run: async (name: 'try' | 'tap' | 'logs', input: Record<string, unknown> = {}) => (await b.run(name, input)).text };
}

describe('tap and logs on a real app (design 5.3)', { timeout: 60_000 }, () => {
  it('logs has the server and app lines of a tap session that is still open', async () => {
    const w = await worker();
    expect(await w.run('tap', { action: 'press', id: 'SCR-001.add' })).toContain('calls: addTask(a=1) ok');
    expect(await w.run('logs', { source: 'server' })).toContain('server: mode test');
    expect(await w.run('logs', { source: 'app' })).toBe('app: {"level":"info","source":"app","event":"added"}');
    // read from where the last call stopped
    expect(await w.run('logs', { source: 'app' })).toBe('app: nothing new since the last call');
    await w.run('tap', { action: 'press', id: 'SCR-001.add' });
    expect(await w.run('logs', { source: 'app' })).toBe('app: {"level":"info","source":"app","event":"added"}');
    expect(await w.run('logs', { source: 'server' })).not.toContain('mode test');
  });

  it('tap runs the app as it is now, not as it was when the session began', async () => {
    const w = await worker();
    expect(await w.run('tap', { action: 'press', id: 'SCR-001.dead' })).toContain('nothing changed');
    await w.change('page.html', "if (e.target.dataset.testid === 'SCR-001.add')", "if (['SCR-001.add', 'SCR-001.dead'].includes(e.target.dataset.testid))");
    const after = await w.run('tap', { action: 'press', id: 'SCR-001.dead' });
    expect(after).toContain('the app was opened new');
    expect(after).toContain('calls: addTask(a=1) ok');
  });

  it('an error written while the app opens is not lost', async () => {
    const w = await worker();
    await w.change('page.html', "go('home');", "go('home'); console.error('boom while opening');");
    expect(await w.run('tap', { action: 'press', id: 'SCR-001.add' })).toContain('console: boom while opening');
    expect(await w.run('logs', { source: 'console' })).toContain('console: boom while opening');
  });

  it('what the app wrote is kept when tap cannot open it', async () => {
    const w = await worker();
    await w.change('page.html', "go('home');", "go('home'); console.error('boom before the state was refused');");
    await w.change('runtime/server/main.ts', "return json({ ok: true });\n  if (u.pathname === '/__test/calls')", "{ r.statusCode = 500; return json({ ok: false }); }\n  if (u.pathname === '/__test/calls')");
    expect(await w.run('tap', { action: 'press', id: 'SCR-001.add' })).toContain('the starting state was refused');
    expect(await w.run('logs', { source: 'console' })).toContain('console: boom before the state was refused');
  });

  it('a build that fails under tap can be read with logs', async () => {
    const w = await worker();
    await w.f.put(join(w.f.app, 'bad.txt'), 'SyntaxError: <APP>/frontend/screens/SCR-006/Screen.tsx: Unexpected token (12:4)');
    expect(await w.run('tap', { action: 'press', id: 'SCR-001.add' })).toContain('the app does not build');
    expect(await w.run('logs', { source: 'build' })).toContain('frontend/screens/SCR-006/Screen.tsx:12: Unexpected token');
  });
});

describe('try on a real app (design 5.3)', { timeout: 60_000 }, () => {
  it('builds the copy, opens its screen and runs the tests of live; logs then has what the server said', async () => {
    const w = await worker();
    // live/ has its libraries, as a generated app does
    await w.f.put(join(w.f.paths.live, 'node_modules/.keep'), '');
    await symlink(join(HARNESS_ROOT, 'node_modules/playwright'), join(w.f.paths.live, 'node_modules/playwright'));
    await w.f.put(join(w.f.paths.live, 'tests/SCR-001/screen.spec.ts'), `import { expect, test } from 'playwright/test';
test('T-1 says hello', async ({ page }) => { await page.goto('/'); await expect(page.getByTestId('SCR-001.title')).toHaveText('Hello'); });
test('T-2 the total @money', async () => { expect('22.00').toBe('23.50'); });`);
    const failed = await w.run('try');
    expect(failed).toContain('try: fail  build ok, 2 tests: 1 passed, 1 failed');
    expect(failed).toContain('expected "23.50", got "22.00"');
    expect(failed).not.toContain(w.f.app);
    expect(await w.run('try', { only: ['T-1'] })).toContain('try: pass  build ok, 1 tests: 1 passed, 0 failed');
    expect(await w.run('try', { tests: 'none' })).toContain('try: pass  build ok, no tests asked for');
    expect(await w.run('logs', { source: 'server', contains: 'mode test' })).toContain('server: mode test');
  });
});
