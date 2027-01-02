import { readFile, readdir, readlink } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { HarnessError, exists, openTests } from '../../../src/core/index.ts';
import { formBatch } from '../../../src/gate/batch.ts';
import { createGate, type CrashPoint } from '../../../src/gate/index.ts';
import { SCREENS, all, git, put, world, type World } from './world.ts';

vi.setConfig({ testTimeout: 90_000 }); // real git: slow when the machine is busy

let w: World;
beforeEach(async () => { w = await world(); });
afterEach(async () => { await w.clean(); });

describe('a batch (design 4.12)', () => {
  test('five good screens move live once, with one commit each', async () => {
    const tasks = await Promise.all(SCREENS.map((s) => w.screenTask(s, 'good')));
    const verdicts = await all(w, tasks);
    expect(verdicts.map((v) => v.verdict)).toEqual(Array(5).fill('pass'));
    expect(w.calls.moves).toBe(1);
    expect(await git(w.paths.live, 'rev-list', '--count', 'HEAD')).toBe('6');
    for (const t of tasks) expect(await git(w.paths.live, 'log', '--format=%(trailers:key=Task-ID)')).toContain(t.id);
    expect(tasks.every((t) => t.status === 'done' && !t.holds_lease)).toBe(true);
  });
  test('one bad screen leaves with a try, four pass', async () => {
    const tasks = await Promise.all(SCREENS.map((s, i) => w.screenTask(s, i === 2 ? 'TESTBAD' : 'good')));
    const verdicts = await all(w, tasks);
    expect(verdicts.map((v) => v.verdict)).toEqual(['pass', 'pass', 'fail', 'pass', 'pass']);
    expect(tasks[2]!.done_failures).toBe(1);
    expect(await w.live('frontend/screens/SCR-3/Screen.tsx')).toBe('empty');
  });
  test('the web build runs beside the checks, and has ended before another batch is staged', async () => {
    const said: string[] = [];
    const { buildWeb } = w.deps.trials;
    const { check } = w.deps.checks;
    let begun = (): void => {};
    const building = new Promise<void>((done) => { begun = done; });
    w.deps.trials.buildWeb = async (dir, o) => {
      said.push('build');
      begun();
      if (said.length === 1) await new Promise<void>((done) => o!.signal!.addEventListener('abort', () => done())); // a slow one
      said.push('built');
      return buildWeb(dir, o);
    };
    w.deps.checks.check = async (o) => { await building; return check(o); }; // never answers if the build waits for it
    const { resetStaging } = w.deps.workspace;
    w.deps.workspace.resetStaging = async (commit) => { said.push('stage'); return resetStaging(commit); };
    const verdicts = await all(w, [await w.screenTask('SCR-1', 'TYPEBAD'), await w.screenTask('SCR-2', 'good')]);
    expect(verdicts.map((v) => v.verdict)).toEqual(['fail', 'pass']);
    expect(said.slice(said.indexOf('build'))).toEqual(['build', 'built', 'stage', 'build', 'built']);
  });
  test('two tasks that only together break the build: the later one is charged', async () => {
    const tasks = [await w.screenTask('SCR-1', 'HALF'), await w.screenTask('SCR-2', 'HALF')];
    expect((await all(w, tasks)).map((v) => v.verdict)).toEqual(['pass', 'fail']);
    expect(tasks.map((t) => t.done_failures)).toEqual([0, 1]);
  });
  test('plain live broken: nobody is charged, the task is held and a shared fault is open', async () => {
    await put(w.paths.live, 'frontend/screens/SCR-5/Screen.tsx', 'NOBUILD');
    await git(w.paths.live, 'commit', '-qam', 'broken');
    const t = await w.screenTask('SCR-1', 'good');
    void w.gate.submit(t.id);
    await expect.poll(() => w.mem.faults.length, { timeout: 8000 }).toBe(1);
    expect([t.done_failures, t.status, w.mem.faults[0]!.sorted_as, w.gate.queueLength()]).toEqual([0, 'publishing', 'shared', 1]);
  });
  test('did-not-run is never a pass and never a try', async () => {
    const t = await w.screenTask('SCR-1', 'SKIP');
    const [v] = await all(w, [t]);
    expect([v!.verdict, v!.text.startsWith('did-not-run'), t.done_failures, t.status, w.calls.moves]).toEqual(['did-not-run', true, 0, 'blocked', 0]);
  });
  test('a screen nobody could write a test for is published as not proven; one whose tests could not run is not', async () => {
    const real = w.deps.trials.runTests;
    w.deps.trials.runTests = async (r, o) => {
      const run = await real(r, o);
      return { ...run, results: run.results.map((x) => ({ ...x, message: 'did-not-run: no starting state typical for SCR-1.' })) };
    };
    const [v] = await all(w, [await w.screenTask('SCR-1', 'SKIP')]);
    expect([v!.verdict, v!.text]).toEqual(['pass', expect.stringContaining('not proven by tests: nobody could write one for SCR-1')]);
    // the files of its tests are there, so that they did not run is a fault of the machine
    const tests = await w.task('SCR-2', { 'tests/SCR-2/screen.spec.ts': 'x' }, { role: 'test-writer', lease: ['tests/SCR-2/'] });
    const both = await all(w, [tests, await w.screenTask('SCR-2', 'SKIP')]);
    expect(both[1]!.verdict).toBe('did-not-run');
  });
  describe('a machine fault while publishing', () => {
    test('once: the same tasks go again and pass, without a try', async () => {
      const move = w.deps.workspace.moveLive;
      let first = true;
      w.deps.workspace.moveLive = async (from, commit) => {
        await move(from, commit);
        if (first) { first = false; throw new Error('EIO'); } // the worst moment: live moved and nothing says so
      };
      const tasks = [await w.screenTask('SCR-1', 'good'), await w.screenTask('SCR-2', 'good')];
      expect((await all(w, tasks)).map((v) => v.verdict)).toEqual(['pass', 'pass']);
      expect(tasks.map((t) => [t.status, t.done_failures])).toEqual([['done', 0], ['done', 0]]);
      expect(await w.live('frontend/screens/SCR-2/Screen.tsx')).toBe('good');
    });
    test('after the record was written: the publication is finished, and the worker hears pass', async () => {
      let first = true;
      w.deps.probe = (point) => { if (point === 'committed' && first) { first = false; throw new Error('EIO'); } };
      const t = await w.screenTask('SCR-1', 'good');
      expect((await all(w, [t]))[0]!.verdict).toBe('pass');
      expect([t.status, w.calls.moves]).toEqual(['done', 1]);
    });
    test('every time: blocked after two more, said as not run, and marked so that its work is kept', async () => {
      w.deps.workspace.resetStaging = async () => { throw new Error('ENOSPC'); };
      const t = await w.screenTask('SCR-1', 'good');
      const [v] = await all(w, [t]);
      expect([v!.verdict, t.status, t.done_failures, t.brief.not_run]).toEqual(['did-not-run', 'blocked', 0, true]);
      expect(v!.text).toContain('ENOSPC');
    });
    test('caused by one task: the others beside it are published', async () => {
      const bad = await w.screenTask('SCR-1', 'good');
      const fine = await w.screenTask('SCR-2', 'good');
      const real = w.deps.workspace.moveLive;
      w.deps.workspace.moveLive = async (from, commit) => {
        if ((await git(from, 'show', `${commit}:frontend/screens/SCR-1/Screen.tsx`)) === 'good') throw new Error('EPERM');
        return real(from, commit);
      };
      expect((await all(w, [bad, fine])).map((v) => v.verdict)).toEqual(['did-not-run', 'pass']);
    });
  });
  test('a file that live changed meanwhile is a conflict without a try', async () => {
    const late = await w.screenTask('SCR-1', 'late');
    await w.deps.workspace.makeCopy(late); // a real clone, so it can be brought up to date
    await put(late.copy!, 'frontend/screens/SCR-1/Screen.tsx', 'late');
    await all(w, [await w.screenTask('SCR-1', 'good')]);
    const [v] = await all(w, [late]);
    expect([v!.verdict, v!.conflict, late.done_failures, late.status]).toEqual(['fail', true, 0, 'running']);
    expect(await w.live('frontend/screens/SCR-1/Screen.tsx')).toBe('good');
  });
  test('a file outside the lease blocks that task only', async () => {
    const wrong = await w.task('SCR-1', { 'frontend/kit/X.tsx': 'good' });
    const [a, b] = await all(w, [wrong, await w.screenTask('SCR-2', 'good')]);
    expect([a!.verdict, wrong.status, b!.verdict]).toEqual(['did-not-run', 'blocked', 'pass']);
  });
  test('an unsteady test blocks only when it guards money', async () => {
    const [a] = await all(w, [await w.screenTask('SCR-1', 'FLAKY')]);
    const [b] = await all(w, [await w.screenTask('SCR-2', 'FLAKY MONEY')]);
    expect([a!.verdict, b!.verdict]).toEqual(['pass', 'fail']);
  });
  test('tests that pass on the shell are refused, tests that fail there pass', async () => {
    const as = (): Partial<TaskRecord> => ({ role: 'test-writer', lease: ['tests/SCR-1/'] });
    const [weak] = await all(w, [await w.task('SCR-1', { 'tests/SCR-1/weak.ts': 'x' }, as())]);
    const [good] = await all(w, [await w.task('SCR-1', { 'tests/SCR-1/screen.ts': 'x' }, as())]);
    expect([weak!.verdict, good!.verdict]).toEqual(['fail', 'pass']);
    expect(weak!.text).toContain('proves_nothing');
    // these runs are meant to fail, so what is not there is waited for briefly
    expect(new Set(w.calls.asked.map((o) => (o as { quick?: boolean }).quick))).toEqual(new Set([true]));
  });
  test('all writers of a batch are tried on the same two empty apps, and a built page stays real (S13)', async () => {
    const isStub = (text: string): boolean => text === 'empty' || text === 'shell';
    w.deps.generators = { ...w.deps.generators, isStub };
    await all(w, [await w.screenTask('SCR-5', 'good')]);
    const { buildWeb } = w.deps.trials;
    const apps: string[] = [];
    w.deps.trials.buildWeb = async (dir, o) => {
      if (dir.includes('gate-')) apps.push((await Promise.all(SCREENS.map((s) => readFile(`${dir}/frontend/screens/${s}/Screen.tsx`, 'utf8')))).join(' '));
      return buildWeb(dir, o);
    };
    const writer = (s: string) => w.task(s, { [`tests/${s}/screen.ts`]: 'x' }, { role: 'test-writer', lease: [`tests/${s}/`] });
    w.mem.tasks.push({ ...(await writer('SCR-4')), id: 'tsk_later', status: 'running' }); // somebody still writes: the two are made before they are asked for
    w.gate.tick();
    const both = ['empty empty empty empty good', 'shell shell shell shell good'];
    await expect.poll(() => apps, { timeout: 8000 }).toEqual(both);
    apps.length = 0;
    const verdicts = await all(w, await Promise.all(['SCR-1', 'SCR-2', 'SCR-3'].map(writer)));
    expect(verdicts.map((v) => v.verdict)).toEqual(['pass', 'pass', 'pass']);
    expect([...new Set(apps)].sort()).toEqual(both); // the same content, so build-web makes each once
  });
  test('the head start of the empty apps gives way to other work and to a pause', async () => {
    const { buildWeb } = w.deps.trials;
    let [begun, left] = [0, 0];
    w.deps.trials.buildWeb = async (dir, o) => {
      if (!dir.includes('gate-ahead')) return buildWeb(dir, o);
      begun += 1;
      await new Promise((_, stopped) => o!.signal!.addEventListener('abort', () => { left += 1; stopped(new Error('stopped')); }));
      return buildWeb(dir, o);
    };
    const lines = w.mem.tasks;
    lines.push({ ...(await w.task('SCR-4', {}, { role: 'test-writer', lease: ['tests/SCR-4/'] })), id: 'tsk_later', status: 'running' });
    w.gate.tick();
    await expect.poll(() => begun, { timeout: 8000 }).toBe(1);
    const [v] = await all(w, [await w.screenTask('SCR-5', 'good')]);
    expect([v!.verdict, left]).toEqual(['pass', 1]);
    w.gate.tick();
    await expect.poll(() => begun, { timeout: 8000 }).toBe(2);
    await w.gate.stopPreview();
    expect([begun, left]).toEqual([2, 2]); // and the second of the two is not begun
  });
  test('a test writer that only wrote starting states is not tried on an empty screen (C1)', async () => {
    const before = w.calls.tests;
    const [only] = await all(w, [await w.task('SCR-1', { 'tests/SCR-1/states/typical.json': '{"base":"typical"}' }, { role: 'test-writer', lease: ['tests/SCR-1/'] })]);
    expect([only!.verdict, w.calls.tests - before]).toEqual(['pass', 0]);
  });
  test('demo rows the app cannot start with go back to their writer with the reason; they are no fault of the machine', async () => {
    const serve = w.deps.trials.serve;
    w.deps.trials.serve = async (app, o) => {
      if (app.dir === w.paths.staging) throw new HarnessError('app_data', 'Booking b-11 points with "flat" at Flat flat-6, which does not exist');
      return serve(app, o);
    };
    const [verdict] = await all(w, [await w.task(null, { 'shared/demo/index.ts': 'export const extra = {};' }, { role: 'data', lease: ['shared/demo/'] })]);
    expect(verdict!.verdict).toBe('fail');
    expect(verdict!.text).toContain('points with "flat" at Flat flat-6, which does not exist');
  });
  test('backend tasks are judged one at a time, each on a new database', async () => {
    const serve = w.deps.trials.serve;
    const open = new Set<string>(), found: string[][] = [];
    w.deps.trials.serve = async (app, o) => {
      if (o.store !== 'pg') return serve(app, o);
      if (open.has(o.dataDir)) throw new Error('error in_use'); // the app server lets one process into a data folder
      open.add(o.dataDir);
      found.push(await readdir(o.dataDir).catch(() => [])); // an old database may refuse the migrations of today
      await put(o.dataDir, 'pg/made', 'x');
      return { ...(await serve(app, o)), stop: async () => void open.delete(o.dataDir) };
    };
    const nothing = (area: string) => w.task(null, {}, { role: 'backend', lease: [`backend/${area}/`] }); // a worker with nothing to add
    const verdicts = await all(w, [await nothing('a'), await nothing('b')]);
    expect(verdicts.map((v) => v.verdict)).toEqual(['pass', 'pass']);
    expect(found).toEqual([[], []]);
  });
  test('a backend task re-tests the screens that call its area; other backend work re-tests all (S11); in memory only what changed', async () => {
    const screens = await Promise.all(['SCR-1', 'SCR-2'].map((s) => w.screenTask(s, 'good')));
    await all(w, screens);
    for (const t of screens) w.mem.tasks.find((x) => x.id === t.id)!.status = 'done';
    const load = w.deps.models.load;
    w.deps.models.load = async (dir) => ({ ...(await load(dir)), calls: { addBox: { area: 'a' } } }) as never;
    w.deps.models.uses = () => ({ addBox: { screens: ['SCR-2'], calls: [], rules: [], words: [], messages: [], tests: [], files: [] } });
    const run = async (area: string) => {
      w.calls.asked.length = 0;
      const t = await w.task(null, { [`backend/${area}/h.ts`]: 'x' }, { role: 'backend', area, lease: [`backend/${area}/`] });
      expect((await all(w, [t]))[0]!.verdict).toBe('pass');
      return w.calls.asked.map((o) => [...o.screens].sort().join(' '));
    };
    expect(await run('a')).toEqual(['SCR-2']); // the database: in memory these very screens have passed
    expect(await run('tables')).toEqual(['SCR-1 SCR-2']);
    w.deps.checks.fingerprint = async (_d, _m, s) => `new ${s}`; // something they depend on is different now
    expect(await run('a')).toEqual(['SCR-2', 'SCR-2']); // memory, then the database
  });
  test('a test left out on purpose does not keep the tables out; one that broke off does', async () => {
    const [one] = await all(w, [await w.screenTask('SCR-1', 'good')]);
    expect(one!.verdict).toBe('pass');
    w.mem.tasks[0]!.status = 'done';
    const real = w.deps.trials.runTests;
    let message = 'skipped, did-not-run: no starting state empty for SCR-1.';
    w.deps.trials.runTests = async (r, o) => {
      const run = await real(r, o);
      return { ...run, verdict: 'did-not-run', results: [...run.results, { ...run.results[0]!, id: 'TC-01', verdict: 'did-not-run', message }] };
    };
    const tables = async () => (await all(w, [await w.task(null, { 'backend/generated/schema.ts': message }, { role: 'backend', area: 'tables', lease: ['backend/generated/'] })]))[0]!;
    expect((await tables()).verdict).toBe('pass');
    message = 'the browser was closed';
    expect(await tables()).toMatchObject({ verdict: 'did-not-run', text: expect.stringContaining('did not run on the pg store') });
  });
  test('a screen nobody could write a test for does not keep the tables out', async () => {
    await all(w, [await w.screenTask('SCR-1', 'good')]);
    w.mem.tasks[0]!.status = 'done';
    const real = w.deps.trials.runTests;
    w.deps.trials.runTests = async (r, o) => {
      const run = await real(r, o);
      return { ...run, verdict: 'did-not-run', results: run.results.map((x) => ({ ...x, verdict: 'did-not-run', message: 'did-not-run: no starting state typical for SCR-1.' })) };
    };
    const tables = async (text: string) => (await all(w, [await w.task(null, { 'backend/generated/schema.ts': text }, { role: 'backend', area: 'tables', lease: ['backend/generated/'] })]))[0]!;
    expect((await tables('one')).verdict).toBe('pass');
  });
  describe('a screen whose own tests are all that fails', () => {
    const many = (passes: () => number, total = 10) => {
      const real = w.deps.trials.runTests;
      w.deps.trials.runTests = async (r, o) => {
        const run = await real(r, o);
        const results = run.results.flatMap((x) => (x.screen !== 'SCR-1' ? [x] : Array.from({ length: total }, (_, i) => ({ ...x, id: `SCR-1.test.${i}`, title: `test ${i}`, book_lines: [], verdict: i < passes() ? 'pass' as const : 'fail' as const, message: i < passes() ? undefined : 'wrong', got: 'nothing' }) as typeof x)));
        return { ...run, verdict: results.some((x) => x.verdict === 'fail') ? 'fail' as const : 'pass' as const, results };
      };
    };
    const FILE = 'frontend/screens/SCR-1/Screen.tsx';

    test('the best try is kept with its files, and a check that fails later does not replace it', async () => {
      let passes = 9;
      many(() => passes);
      const t = await w.screenTask('SCR-1', 'good one');
      for (const [text, n] of [['good two', 9], ['worse', 4], ['TYPEBAD', 9]] as const) {
        passes = n;
        await put(t.copy!, FILE, text);
        w.mem.tasks[0]!.status = 'publishing';
        expect((await all(w, [t]))[0]!.verdict).toBe('fail');
      }
      const kept = w.mem.tasks[0]!.brief.kept as { passed: number; total: number; dir: string; failed: unknown[] };
      expect([kept.passed, kept.total, await readFile(`${kept.dir}/${FILE}`, 'utf8')]).toEqual([9, 10, 'good two']);
      expect(kept.failed).toEqual([{ id: 'SCR-1.test.9', title: 'test 9', message: 'wrong', got: 'nothing' }]);
      expect(w.mem.tasks[0]!.brief.last_tests).toBeUndefined(); // the newest work did not even pass the check
    });

    test('goes in as it is only when the conductor says so and more than half pass; what fails is no pass anywhere', async () => {
      let passes = 9;
      many(() => passes);
      const t = await w.screenTask('SCR-1', 'good');
      t.kind = 'screen';
      expect((await all(w, [t]))[0]!.verdict).toBe('fail');
      const again = async (text: string) => {
        await put(t.copy!, FILE, text);
        Object.assign(w.mem.tasks[0]!, { status: 'publishing', brief: { ...w.mem.tasks[0]!.brief, as_is: true } });
        return (await all(w, [t]))[0]!.verdict;
      };
      passes = 5;
      expect(await again('good, half')).toBe('fail');
      passes = 9;
      expect(await again('good, nine')).toBe('pass');
      expect(await w.live(FILE)).toBe('good, nine');
      const done = w.mem.tasks[0]!;
      expect([done.status, done.outcome!.say]).toEqual(['done', 'Work SCR-1 works, but 1 of its 10 tests fails: “test 9” (expected something else, got nothing).']);
      expect(w.mem.seen.findLast((v) => v.check === 'gate.screen')!.verdict).toBe('fail');
      // not open, or a repair would start at once; not fixed either
      expect(w.mem.faults.filter((f) => f.check === 'SCR-1.test.9').map((f) => f.status)).toEqual(['unfixed']);
      expect(openTests(w.mem.tasks, w.mem.seen).map((o) => o.failed.map((f) => f.id))).toEqual([['SCR-1.test.9']]);

      // the tables are no reason to fail for what was known before
      const tables = await w.task(null, { 'backend/generated/schema.ts': 'x' }, { role: 'backend', area: 'tables', lease: ['backend/generated/'] });
      expect((await all(w, [tables]))[0]!.verdict).toBe('pass');
      passes = 8;
      const worse = await w.task(null, { 'backend/generated/schema.ts': 'y' }, { role: 'backend', area: 'tables', lease: ['backend/generated/'] });
      expect((await all(w, [worse]))[0]).toMatchObject({ verdict: 'fail', text: expect.stringContaining('SCR-1.test.8') });

      // a repair that makes them all pass takes them off every list
      passes = 10;
      const fix = await w.task('SCR-1', { [FILE]: 'repaired' }, { role: 'fixer' });
      expect((await all(w, [fix]))[0]!.verdict).toBe('pass');
      expect(openTests(w.mem.tasks, w.mem.seen)).toEqual([]);
      expect(w.mem.faults.find((f) => f.check === 'SCR-1.test.9')!.status).toBe('fixed');
    });
  });
  test('a shared change goes with its note in the same commit', async () => {
    const t = await w.task(null, { 'shared/calls/a/x.ts': 'x' }, { role: 'shared-fixer', lease: ['shared/calls/'] });
    expect((await all(w, [t]))[0]!.verdict).toBe('pass');
    expect(JSON.parse(await w.live('shared/changes/1.json'))).toMatchObject({ kind: 'shared_note', revision: 1 });
    expect([w.mem.notes[0]!.commit, w.mem.build.shared_revision]).toEqual([await w.head(), 1]);
  });
  test('a shared change that breaks a call test is charged and not published', async () => {
    const t = await w.task(null, { 'shared/calls/a/x.ts': 'NORULE' }, { role: 'shared-fixer', lease: ['shared/calls/'] });
    expect([(await all(w, [t]))[0]!.verdict, t.done_failures, w.calls.moves]).toEqual(['fail', 1, 0]);
    // the published app's own unit results need a copy of it, not a build: the one build is the batch's
    expect([w.calls.unitApps.some((dir) => dir.includes('gate-live')), w.calls.builds]).toEqual([true, 1]);
  });
  test('a call test that passes while no call is written is refused', async () => {
    const t = await w.task(null, { 'tests/calls/a.test.ts': 'WEAK' }, { role: 'test-writer', lease: ['tests/calls/'] });
    const [v] = await all(w, [t]);
    expect(v!.text).toContain('U-weak: error proves_nothing');
  });
  test('a call test that stops before any call is refused with its file; another writer\'s is not this task\'s', async () => {
    const real = w.deps.trials.runUnits;
    const message = 'error no_call: the test stopped. startCalls({ base, now, rows }). It said: expected null not to be null';
    const one = (id: string) => ({ id, title: `${id} cancels`, screen: null, verdict: 'fail', unsteady: false, ms: 1, message, book_lines: [id], guards: [] });
    w.deps.trials.runUnits = (async () => ({ verdict: 'fail', results: [one('OP-3.t1'), one('OP-9.t1')], console: [] })) as never;
    try {
      const t = await w.task(null, { 'tests/calls/b/b.test.ts': "test('OP-3.t1 cancels', () => {});" }, { role: 'test-writer', lease: ['tests/calls/b/'] });
      const [v] = await all(w, [t]);
      expect(v!.verdict).toBe('fail');
      expect(v!.text).toContain('OP-3.t1: error starting_data');
      expect(v!.text).not.toContain('OP-9');
    } finally { w.deps.trials.runUnits = real; }
  });
  test('who judges a disputed test may correct it, never take it out', async () => {
    const path = 'tests/calls/c/c.test.ts';
    const as: Partial<TaskRecord> = { role: 'test-writer', lease: ['tests/calls/c/'] };
    const two = "test('OP-1.t1 good', () => {});\ntest('OP-1.t2 good', () => {});";
    expect((await all(w, [await w.task(null, { [path]: two }, as)]))[0]!.verdict).toBe('pass');
    const judge = (text: string) => w.task(null, { [path]: text }, { ...as, brief: { dispute: {} } });
    const [gone] = await all(w, [await judge("test('OP-1.t1 good', () => {});")]);
    expect([gone!.verdict, gone!.text.includes('OP-1.t2: error test_gone')]).toEqual(['fail', true]);
    expect((await all(w, [await judge(two.replace('good', 'better'))]))[0]!.verdict).toBe('pass');
  });
  test('a journey writer is judged on its journey alone, on empty screens of every screen it walks', async () => {
    const t = await w.task(null, { 'tests/journeys/flw-1/start.spec.ts': 'x' }, { role: 'test-writer', kind: 'journey-tests', screens: ['SCR-1', 'SCR-2'], lease: ['tests/journeys/flw-1/'] });
    await all(w, [t]);
    expect(w.calls.asked.map((o) => o.screens)).toEqual([[], []]); // the empty screen, then the shell
    expect(w.calls.asked.map((o) => o.journeys)).toEqual([['flw-1'], ['flw-1']]); // the folder's journey, not every `start.spec.ts`
  });
  test('test writers judged side by side do not share the folder with the empty handlers', async () => {
    const tasks = await Promise.all(['a', 'b', 'c'].map((n) => w.task(null, { [`tests/calls/${n}.test.ts`]: 'good' }, { role: 'test-writer', lease: ['tests/calls/'] })));
    const verdicts = await all(w, tasks);
    expect(verdicts.map((v) => `${v.verdict} ${v.verdict === 'pass' ? '' : v.text}`)).toEqual(['pass ', 'pass ', 'pass ']);
    const stubs = w.calls.unitApps.filter((dir) => dir.includes('gate-stubs'));
    expect([stubs.length, new Set(stubs).size]).toEqual([3, 3]);
  });
  test('shared changes go first, but not before a screen that waited max_wait_s; tests go before their screen', async () => {
    const shared = await w.task(null, { 'shared/rules/a.ts': 'x' }, { role: 'shared-fixer', lease: ['shared/rules/'] });
    const screen = await w.screenTask('SCR-1', 'good');
    const tests = await w.task('SCR-1', { 'tests/SCR-1/a.ts': 'x' }, { role: 'test-writer', lease: ['tests/SCR-1/'] });
    const rules = { max: 5, fillMs: 0, maxWaitMs: 300 };
    const pick = (now: number, ...tasks: TaskRecord[]) => formBatch(tasks.map((task, i) => ({ task, since: i })), now, rules, () => false);
    expect(pick(10, screen, shared)).toEqual({ kind: 'go', batch: [shared] });
    expect(pick(301, screen, shared)).toEqual({ kind: 'go', batch: [screen] });
    expect(pick(10, screen, tests)).toEqual({ kind: 'go', batch: [tests] });
    // a batch of one waits to be filled only while something is still being written that could join it
    const alone = [{ task: screen, since: 0 }];
    const filling = { max: 5, fillMs: 30_000, maxWaitMs: 300_000 };
    expect(formBatch(alone, 10, filling, () => false, true)).toEqual({ kind: 'wait', ms: 29_990 });
    expect(formBatch(alone, 10, filling, () => false, false)).toEqual({ kind: 'go', batch: [screen] });
  });
});

describe('publication and recovery (design 4.14)', () => {
  test('a failing start test on the preview rolls live back and charges the lone task', async () => {
    w.control.previewFails = true;
    const t = await w.screenTask('SCR-1', 'good');
    const [v] = await all(w, [t]);
    expect([v!.verdict, t.done_failures, w.mem.pubs.at(-1)!.state]).toEqual(['fail', 1, 'rolled_back']);
    expect(await w.live('frontend/screens/SCR-1/Screen.tsx')).toBe('empty');
    expect(w.mem.pubs.at(-1)!.commit).toBe(await w.head());
  });
  for (const point of ['before-move', 'live-moved', 'committed', 'activated', 'verified', 'rolled-back-written', 'live-back'] as CrashPoint[]) {
    test(`a crash at ${point} comes back whole`, async () => {
      const back = point === 'rolled-back-written' || point === 'live-back';
      Object.assign(w.control, { crashAt: point, previewFails: back });
      const t = await w.screenTask('SCR-1', 'good');
      const crash = w.untilCrash();
      void w.gate.submit(t.id);
      await crash;
      Object.assign(w.control, { crashAt: null, previewFails: false });
      const again = createGate(w.deps);
      await again.recover();
      const published = ['committed', 'activated', 'verified'].includes(point);
      expect(await w.live('frontend/screens/SCR-1/Screen.tsx')).toBe(published ? 'good' : 'empty');
      expect([t.status, again.queueLength()]).toEqual(published ? ['done', 0] : ['publishing', 1]);
      expect(w.mem.pubs.at(-1)!.commit).toBe(await w.head());
      if (published || back) expect(await readlink(w.paths.preview)).toContain((await w.head()).slice(0, 12));
      if (!published) expect((await again.submit(t.id)).verdict).toBe('pass');
    });
  }
  test('the check of a new build gets the saved data without the lock of the running server', async () => {
    w.mem.build.phase = 'preview1';
    await w.gate.startPreview();
    await put(w.paths.data, 'v1/store.json', 'saved');
    await put(w.paths.data, 'v1/store.lock', String(process.pid)); // the preview server holds it
    const seen: boolean[][] = [];
    const serve = w.deps.trials.serve.bind(w.deps.trials);
    w.deps.trials.serve = async (app, o) => {
      if (o.dataDir.includes('gate-verify')) seen.push([await exists(`${o.dataDir}/store.json`), await exists(`${o.dataDir}/store.lock`)]);
      return serve(app, o);
    };
    await all(w, [await w.screenTask('SCR-1', 'good')]);
    expect(seen).toEqual([[true, false]]);
  });
  for (const data of ['keep', 'that-day'] as const) {
    test(`going back to v1 is a new version, data ${data}`, async () => {
      w.mem.build.phase = 'preview1';
      await w.gate.startPreview();
      await put(w.paths.data, 'v1/store.json', 'old');
      await all(w, [await w.screenTask('SCR-1', 'good')]);
      expect(w.mem.build.app_version).toBe('v2');
      await put(w.paths.data, 'v2/store.json', 'typed later');
      const pub = await w.gate.restore('v1', data);
      expect([pub.state, pub.app_version, w.mem.build.app_version]).toEqual(['recorded', 'v3', 'v3']);
      expect(await w.live('frontend/screens/SCR-1/Screen.tsx')).toBe('empty');
      const { readFile } = await import('node:fs/promises');
      expect(await readFile(`${w.paths.data}/v3/store.json`, 'utf8')).toBe(data === 'keep' ? 'typed later' : 'old');
      expect(await exists(`${w.paths.data}/v2/store.json`)).toBe(true);
      expect(await git(w.paths.live, 'tag')).toBe('v1\nv2\nv3');
    });
  }
  test('a house rule that is younger than a version does not keep a person from it, a type error does', async () => {
    w.mem.build.phase = 'preview1';
    await w.gate.startPreview();
    await all(w, [await w.screenTask('SCR-1', 'good')]);
    const found = (name: 'house' | 'types', check: string) => async () => ({
      verdict: 'fail' as const, text: '', steps: [{ name, verdict: 'fail' as const, ms: 1, problems: [{ check, file: 'frontend/screens/SCR-1/Screen.tsx', line: 1, symbol: null, message: 'not so' }] }],
    });
    w.deps.checks.whole = found('types', 'TS2322');
    await expect(w.gate.restore('v1', 'keep')).rejects.toThrow('v1 does not start any more, so nothing was changed: not so');
    expect(w.mem.build.app_version).toBe('v2');
    w.deps.checks.whole = found('house', 'HR-34');
    expect((await w.gate.restore('v1', 'keep')).app_version).toBe('v3');
    expect(await w.live('frontend/screens/SCR-1/Screen.tsx')).toBe('empty');
  });
});
