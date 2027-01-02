/** What a weak model does wrong may cost its own piece of the app, never the whole build, and is always said in the honest list. */
import { mkdtemp, readFile, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { statusLines } from '../../../src/cli/commands/status.ts';
import type { Parts } from '../../../src/conductor/parts.ts';
import { shortenTests, withoutTests } from '../../../src/conductor/shorten-tests.ts';
import { Tasks } from '../../../src/conductor/tasks.ts';
import { FakeClock } from '../../../src/core/index.ts';
import type { FaultRecord, StateStore, TaskRecord, VerificationRecord } from '../../../src/contracts/index.ts';
import { drive, live, newDisk, play, type Script } from './pretend.ts';

async function build(script: Script) {
  const l = live(newDisk(), script);
  await play(l);
  return l;
}

describe('a build with a weak model', () => {
  it('goes on without the tests their writer cannot get right, as a failed task that the honest list names', async () => {
    const l = await build({ gate: (key) => !key.startsWith('tests:SCR-002') });
    expect(l.disk.build.status).toBe('finished');
    expect(l.disk.tasks.filter((t) => t.brief.key === 'tests:SCR-002').map((t) => t.status)).toEqual(['failed']);
    expect(l.conductor.snapshot().honest.unproven).toEqual(['Screen SCR-002']);
    expect(l.disk.tasks.find((t) => t.brief.key === 'screen:SCR-002')!.status).toBe('done');
    expect(l.conductor.snapshot().honest.gaps).toContain('No written tests for Screen SCR-002: only the checks made by code looked at it');
  });

  it('gives the strong model one more try at tests about money, permission or saved data, and only at those', async () => {
    const jobs = async (screen: string) => (await build({ gate: (key) => key !== `tests:${screen}` })).starts.filter((s) => s.key === `tests:${screen}`).map((s) => s.job);
    expect(await jobs('SCR-003')).toEqual(['test-writer', 'fixer-try3']);
    expect(await jobs('SCR-002')).toEqual(['test-writer', 'fixer-try3', 'fixer-try3']); // its book line is about money
  });

  it('goes on when a reviewer never answers, after asking once more, and says nobody looked', async () => {
    const l = await build({ worker: (spec) => (spec.task.role === 'reviewer' ? 'stalled' : null) });
    expect(l.disk.build.status).toBe('finished');
    const reviews = l.disk.tasks.filter((t) => t.kind === 'review');
    expect(reviews.every((t) => t.status === 'failed' && t.attempt === 2)).toBe(true);
    expect(l.conductor.snapshot().honest.gaps.filter((g) => g.startsWith('Nobody reviewed the look'))).toHaveLength(reviews.length);
  });

  it('asks the strong model once before it believes that a screen cannot be built', async () => {
    const l = await build({ worker: (spec, key) => (key === 'screen:SCR-002' && spec.job !== 'fixer-try3' ? 'cannot' : null) });
    expect(l.disk.tasks.find((t) => t.brief.key === 'screen:SCR-002')!.status).toBe('done');
    expect(l.starts.filter((s) => s.key === 'screen:SCR-002').map((s) => s.job)).toEqual(['screen', 'fixer-try3']);
    expect(l.disk.questions.filter((q) => q.task)).toEqual([]);
  });

  it('does not come to rest while it works in the answer of the gate to a piece that code finished at a limit', async () => {
    const log: unknown[] = [];
    const byCode = () => log.filter((what) => what === 'finished by code at a limit').length;
    const l = await build({
      handoverMs: 600_000, log: (line) => log.push(line.what), // everything else has ended long before
      worker: (spec, key) => (key === 'screen:SCR-002' && spec.task.files.length > 0 && !byCode() ? 'capped' : null),
      gate: (key) => key !== 'screen:SCR-002' || false,
    });
    expect(byCode()).toBe(1);
    expect(log).not.toContain('nothing can start');
    expect(l.disk.build.status).toBe('finished');
  });

  it('does not call work stuck that was tried again and is done', async () => {
    const l = await build({ gate: (key) => key !== 'rules' });
    expect(l.disk.tasks.filter((t) => String(t.brief.key).split('~')[0] === 'rules').map((t) => t.status === 'done')).toEqual([false, true]);
    expect(statusLines(l.conductor.snapshot()).filter((line) => line.startsWith('Stuck'))).toEqual([]);
  });

  it('starts a new conversation over the same files when one of them breaks the builder, and not for ever', async () => {
    let n = 0;
    const once = await build({ worker: (_, key) => (key === 'screen:SCR-002' && (n += 1) === 1 ? 'harness_fault' : null) });
    expect(once.disk.tasks.filter((t) => t.brief.key === 'screen:SCR-002').map((t) => [t.status, t.restarts])).toEqual([['done', 1]]);
  });
});

describe('a task blocked through no fault of its own', () => {
  const again = async (status: TaskRecord['status']) => {
    const tasks = new Map([['old', { id: 'old', kind: 'screen', role: 'screen', status, title: 'Building it', phase: '4', screen: 'SCR-2', screens: ['SCR-2'], copy: '/work/old', base_commit: 'c1', lease: ['frontend/screens/SCR-2/'], change: null, depends_on: [], files: [{ path: 'frontend/screens/SCR-2/Screen.tsx', action: 'write', sha256: 'x' }], model_ops: [], tries: {}, done_failures: 1, brief: { key: 'screen:SCR-2' } } as unknown as TaskRecord]]);
    const state = { build: () => ({ id: 'b', phase: '4' }), tasks: () => [...tasks.values()], task: (id: string) => tasks.get(id)!, saveTask: async (t: TaskRecord) => void tasks.set(t.id, t) } as unknown as StateStore;
    return { next: await new Tasks(state, new FakeClock(), () => ({}) as never).again('old'), old: () => tasks.get('old')! };
  };

  it('is tried again over the files it wrote: they are not paid for twice, and the old task lets go of them', async () => {
    const { next, old } = await again('blocked');
    expect(next).toMatchObject({ status: 'pending', retry_of: 'old', copy: '/work/old', base_commit: 'c1', done_failures: 1, brief: { key: 'screen:SCR-2~2', let_go: true } });
    expect(next.files).toHaveLength(1);
    expect(old()).toMatchObject({ status: 'cancelled', copy: null });
  });

  it('goes again by itself once when the checks of its tests did not run, and a person is asked only after that', async () => {
    for (const [times, status, asked] of [[1, 'done', 0], [2, 'blocked', 1]] as const) {
      const disk = newDisk();
      let n = 0;
      const l = live(disk, { worker: (spec, key) => {
        if (key.split('~')[0] !== 'call-tests:boxes' || (n += 1) > times) return null;
        const t = disk.tasks.find((x) => x.id === spec.task.id)!; // what the gate saves for a did-not-run
        Object.assign(t, { status: 'blocked', holds_lease: false, brief: { ...t.brief, not_run: true } });
        return 'stalled';
      } });
      await drive(l, l.conductor.start()).catch(() => undefined);
      const mine = disk.tasks.filter((t) => String(t.brief.key).startsWith('call-tests:boxes'));
      expect(mine.map((t) => t.status), String(times)).toEqual(['cancelled', status]);
      expect(disk.questions.filter((q) => q.task === mine[1]!.id)).toHaveLength(asked);
    }
  });

  it('starts from nothing when it had failed itself', async () => {
    expect((await again('failed')).next).toMatchObject({ copy: null, files: [], done_failures: 0 });
  });
});

const TWO = `import { test, expect } from '../kit';

// the fee
test('SCR-1.t1 pays', async () => { expect(1).toBe(2); });

test('SCR-1.t10 lists', async () => { expect(1).toBe(1); });
`;

describe('the last try of a test writer', () => {
  it('takes out the tests of the refused lines and no other', () => {
    const cut = withoutTests('a.spec.ts', TWO, ['SCR-1.t1']);
    expect(cut.left).toEqual(['SCR-1.t1']);
    expect(cut.text).not.toContain('pays');
    expect(cut.text).toContain("test('SCR-1.t10 lists'");
    expect(withoutTests('a.spec.ts', TWO, ['SCR-1.t3'])).toEqual({ text: TWO, left: [] });
    expect(withoutTests('a.spec.ts', TWO, ['SCR-1.t1', 'SCR-1.t10']).text).toBeNull();
  });

  const given = async (check: string, brief: Record<string, unknown> = {}) => {
    const copy = await mkdtemp(join(tmpdir(), 'shorten-'));
    const path = 'tests/SCR-1/screen.spec.ts';
    await mkdir(dirname(join(copy, path)), { recursive: true });
    await writeFile(join(copy, path), TWO);
    let task = { id: 't', kind: 'tests', role: 'test-writer', screen: 'SCR-1', change: null, copy, base_commit: 'c', tries: { f: 3 }, brief, files: [{ path, action: 'write', sha256: 'old' }] } as unknown as TaskRecord;
    const faults = [{ id: 'f', status: 'open', check, symbol: null, book_lines: [], file: path, last_seen: '2' }] as unknown as FaultRecord[];
    const seen: VerificationRecord[] = [];
    const p = {
      d: {
        state: { task: () => task, faults: () => faults, saveFault: async (f: FaultRecord) => void faults.splice(0, 1, f), addVerifications: async (v: VerificationRecord[]) => void seen.push(...v), log: () => {}, publications: () => [] },
        workspace: { showFile: async () => null }, paths: { live: '' },
      },
      tasks: { now: () => 'now', patch: async (_: string, c: Partial<TaskRecord>, b?: object) => (task = { ...task, ...c, brief: { ...task.brief, ...b } }) },
    } as unknown as Parts;
    return { p, copy, path, task: () => task, seen, faults };
  };

  it('sends the rest to the gate and records what was left out as not run, never as passed', async () => {
    const g = await given('SCR-1.t1');
    expect(await shortenTests(g.p, 't')).toBe(true);
    expect(g.task()).toMatchObject({ status: 'publishing', brief: { left_out: ['SCR-1.t1'] } });
    expect(await readFile(join(g.copy, g.path), 'utf8')).not.toContain('pays');
    expect(g.seen.map((v) => [v.item, v.verdict])).toEqual([['SCR-1.t1', 'did-not-run']]);
    expect(g.faults[0]!.status).toBe('dropped');
  });

  it('fails when no test would be left, when it was shortened before, and in a dispute', async () => {
    for (const g of [await given('TL'), await given('SCR-1.t1', { left_out: ['x'] }), await given('SCR-1.t1', { dispute: 'why' })]) {
      expect(await shortenTests(g.p, 't')).toBe(false);
      expect(g.faults[0]!.status).toBe('open');
    }
  });
});
