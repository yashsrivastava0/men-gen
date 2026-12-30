import { spawn, type ChildProcess } from 'node:child_process';
import { appendFile, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BuildPaths, LedgerLine } from '../../../src/contracts/index.ts';
import { FakeClock, buildPaths, listFiles, rememberSecret } from '../../../src/core/index.ts';
import { createState } from '../../../src/state/index.ts';
import { parseLines } from '../../../src/state/lines.ts';
import { put, task } from '../workspace/setup.ts';

vi.setConfig({ testTimeout: 90_000, hookTimeout: 60_000 }); // each save waits for the disk, and a busy machine makes it wait long

let base: string;
let paths: BuildPaths;
let child: ChildProcess | null = null;
beforeEach(async () => { base = await realpath(await mkdtemp(join(tmpdir(), 'mobigen-state-'))); paths = buildPaths(base, 'app'); });
afterEach(async () => { child?.kill('SIGKILL'); child = null; await rm(base, { recursive: true, force: true }); });
const open = () => createState(paths, new FakeClock());
const line = (cost: number, more: Partial<LedgerLine> = {}): LedgerLine => ({
  ts: '', build: 'b', phase: '4', task: 'tsk_1', role: 'screen', job: 'screen', conversation: null, model: 'm', vendor: 'v', level: 'low',
  input: 0, output: 0, cache_read: 0, cache_write: 0, reasoning: 0, cost_micro_usd: cost, ok: true, ...more });
async function run(mode: string, until: RegExp): Promise<string> {
  let out = '';
  child = spawn(process.execPath, ['--expose-gc', join(import.meta.dirname, 'child.ts'), mode, base], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((resolve) => child!.stdout!.on('data', (d) => { out += d; if (until.test(out)) resolve(); }));
  return out;
}
async function killChild(): Promise<void> {
  const ended = new Promise((r) => child!.once('exit', r));
  child!.kill('SIGKILL');
  await ended;
}

describe('what is on disk survives (design 4.14)', () => {
  it('killed in the middle of saves and appends: everything promised is there, every file is whole', async () => {
    let out = await run('write', /saved 5\n/);
    child!.stdout!.on('data', (d) => { out += d; });
    await killChild();
    const promised = Number([...out.matchAll(/saved (\d+)/g)].at(-1)![1]);
    const state = await open();
    const lock = await state.lock();
    expect(state.task('tsk_1').attempt).toBeGreaterThanOrEqual(promised);
    const rows = (await state.transcript('cnv_1').read()) as { n: number }[];
    expect(rows.filter((r) => r.n <= promised)).toHaveLength(promised * 2);
    expect(state.ledger.spent()).toBeGreaterThanOrEqual(promised);
    expect(Math.max(...state.publications().map((p) => Number(p.commit)))).toBeGreaterThanOrEqual(promised);
    expect((await listFiles(paths.state)).filter((f) => f.endsWith('.tmp'))).toEqual([]);
    // the journal goes on without a gap, a repeat or a broken line
    state.emit('log', { after: true });
    state.log({ kind: 'decision', result: 'ok', after: true });
    await state.ledger.add(line(1));
    await state.flush();
    const numbers = (text: string) => text.trim().split('\n').map((l) => (JSON.parse(l) as { seq: number }).seq);
    for (const file of [join(paths.state, 'events.jsonl'), join(paths.logs, 'build.jsonl')]) {
      const seqs = numbers(await readFile(file, 'utf8'));
      expect(seqs).toEqual(seqs.map((_, i) => i + 1));
    }
    await lock.release();
  });

  it('every row survives a file cut off at any byte, except the one that was being written', async () => {
    const state = await open();
    for (const cost of [1, 10, 100]) await state.ledger.add(line(cost, { model: 'mödel' }));
    const file = join(paths.state, 'ledger.jsonl');
    const whole = await readFile(file);
    const ends = [...whole.keys()].filter((i) => whole[i] === 10);
    const keptAt = (cut: number) => ends.filter((e) => cut >= e).length; // a row without its newline is complete too
    for (let cut = 0; cut <= whole.length; cut += 1) expect(parseLines(file, whole.subarray(0, cut)).rows).toHaveLength(keptAt(cut));
    for (const cut of [ends[0]! + 40, ends[1]!]) { // in the middle of a row, and just before a newline
      await writeFile(file, whole.subarray(0, cut));
      const again = await open();
      const kept = keptAt(cut);
      expect(again.ledger.spent()).toBe([0, 1, 11, 111][kept]);
      await again.ledger.add(line(1000));
      expect((await open()).ledger.spent()).toBe([0, 1, 11, 111][kept]! + 1000);
    }
  });

  it('only a torn last line is dropped; damage elsewhere stops the build and changes nothing', async () => {
    const state = await open();
    await state.ledger.add(line(5));
    await appendFile(join(paths.state, 'ledger.jsonl'), '{"cost_micro_usd": 7, "ta');
    const again = await open();
    expect(again.ledger.spent()).toBe(5);
    await again.ledger.add(line(2));
    expect((await open()).ledger.spent()).toBe(7);
    const broken = 'not json\n{"a":1}\n';
    await writeFile(join(paths.state, 'ledger.jsonl'), broken);
    await expect(open()).rejects.toMatchObject({ code: 'damaged_state', message: expect.stringContaining('ledger.jsonl') });
    expect(await readFile(join(paths.state, 'ledger.jsonl'), 'utf8')).toBe(broken);
  });

  it('numbers of events and log lines go on after a restart', async () => {
    const state = await open();
    state.emit('log', { a: 1 });
    state.log({ kind: 'decision', result: 'ok' });
    await state.flush();
    const again = await open();
    again.emit('log', { a: 2 });
    again.log({ kind: 'decision', result: 'ok' });
    await again.flush();
    expect(again.events().map((e) => e.seq)).toEqual([1, 2]);
    expect((await readFile(join(paths.logs, 'build.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l).seq)).toEqual([1, 2]);
  });

  it('a record given out is a copy, and a saved task is on disk before the event says so', async () => {
    const state = await open();
    const seen: string[] = [];
    state.subscribe((e) => void seen.push(e.type));
    const t = task('tsk_1');
    await state.saveTask(t);
    t.title = 'changed later';
    state.task('tsk_1').lease.push('app/');
    expect(state.task('tsk_1')).toMatchObject({ title: 'A screen', lease: ['frontend/screens/SCR-001/'] });
    expect(seen).toEqual(['task.changed']);
  });
});

describe('money, secrets', () => {
  it('sums by task, phase and job in whole micro-dollars', async () => {
    const state = await open();
    await Promise.all([state.ledger.add(line(1.2)), state.ledger.add(line(10, { task: null, job: 'reviewer' })), state.ledger.add(line(100, { phase: '5' }))]);
    for (const s of [state, await open()]) {
      expect([s.ledger.spent(), s.ledger.spent({ task: 'tsk_1' }), s.ledger.spent({ phase: '4' }), s.ledger.spent({ job: 'reviewer' }), s.ledger.spent({ task: 'tsk_1', phase: '5' })]).toEqual([112, 102, 12, 10, 100]);
    }
    await expect(state.ledger.add(line(Number.NaN))).rejects.toMatchObject({ code: 'bad_money' });
  });

  it('a planted key reaches no file', async () => {
    const key = 'planted-in-state-9876543210';
    rememberSecret(key);
    const state = await open();
    await state.saveTask(task('tsk_1', { brief: { report: `the key is ${key}` } }));
    await state.say({ from: 'user', text: key });
    await state.transcript('cnv_1').append({ [key]: key });
    state.log({ kind: 'tool', result: 'ok', output: key });
    state.emit('log', { text: key });
    await state.flush();
    const files = await listFiles(paths.root);
    expect(files.length).toBeGreaterThan(4);
    for (const f of files) expect(await readFile(join(paths.root, f), 'utf8')).not.toContain(key);
  });
});

describe('the build lock', () => {
  it('five processes that start together: exactly one gets it', async () => {
    const code = `import { createState } from '${import.meta.dirname}/../../../src/state/index.ts'; import { buildPaths } from '${import.meta.dirname}/../../../src/core/index.ts';
      const s = await createState(buildPaths(${JSON.stringify(base)}, 'app'));
      console.log(await s.lock().then(() => 'got', (e) => e.code)); await new Promise((r) => setTimeout(r, 4000));`;
    const said = await Promise.all(Array.from({ length: 5 }, () => new Promise<string>((resolve) => {
      const c = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
      c.stdout.once('data', (d) => resolve(String(d).trim()));
      setTimeout(() => c.kill('SIGKILL'), 3900);
    })));
    expect(said.sort()).toEqual(['got', 'locked', 'locked', 'locked', 'locked']);
  });

  it('a living holder is never pushed out; one killed with -9 is taken over', async () => {
    await run('hold', /locked/);
    const state = await open();
    await new Promise((r) => setTimeout(r, 300));
    await expect(state.lock()).rejects.toMatchObject({ code: 'locked', message: expect.stringContaining(String(child!.pid)) });
    await killChild();
    const lock = await state.lock();
    await expect((await open()).lock()).rejects.toMatchObject({ code: 'locked' });
    await lock.release();
    await (await (await open()).lock()).release();
  });
});

describe('leases (design 4.10)', () => {
  it('two tasks that ask at the same moment: one gets all, the other nothing', async () => {
    const { leases } = await open();
    const got = await Promise.all([leases.grant('a', ['frontend/kit/', 'shared/rules/']), leases.grant('b', ['shared/demo/', 'Shared/Rules/gate.ts'])]);
    expect(got).toEqual([true, false]);
    expect(leases.holderOf('shared/demo/index.ts')).toBeNull();
    expect(leases.holderOf('SHARED/rules/index.ts')).toBe('a');
    expect(leases.overlaps(['frontend/kit/'], ['frontend/kit-2/'])).toBe(false);
    expect(leases.covers(['frontend/kit/'], 'frontend/kit/../theme/values.ts')).toBe(false);
    await leases.release('a');
    expect(leases.isFree(['shared/rules/'])).toBe(true);
    await expect(leases.grant('c', ['./'])).rejects.toMatchObject({ code: 'bad_args' });
  });

  it('are rebuilt from the records after a crash; final and blocked tasks hold nothing', async () => {
    const state = await open();
    await state.saveTask(task('tsk_1'));
    await state.saveTask(task('tsk_2', { status: 'blocked', lease: ['shared/rules/'] }));
    await put(paths.state, { 'leases.json': '{"tsk_9": ["frontend/' });
    const again = await open();
    expect(again.leases.holderOf('frontend/screens/SCR-001/Screen.tsx')).toBe('tsk_1');
    expect(again.leases.isFree(['shared/rules/'])).toBe(true);
  });
});
