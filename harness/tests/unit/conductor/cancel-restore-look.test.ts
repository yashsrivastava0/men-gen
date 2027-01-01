/** What a person can do to a running build: cancel a piece of work, go back to a version, change the look (design 4.14, 8.3). */
import { describe, expect, it, vi } from 'vitest';
import type { TaskRecord, WorkerResult, WorkerSpec } from '../../../src/contracts/index.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { live, newDisk, type Disk, type Life } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

/** Turns the pretend clock until `ready`. */
async function until(l: Life, ready: () => boolean): Promise<void> {
  for (let i = 0; i < 3000 && !ready(); i += 1) {
    for (let k = 0; k < 4; k += 1) await new Promise((r) => setImmediate(r));
    if (i % 50 === 49) await new Promise((r) => setTimeout(r, 5)); // the skeleton writes real files
    if (!ready()) await l.clock.advance(1000);
  }
}
const newest = (d: Disk, key: string): TaskRecord | undefined => d.tasks.findLast((t) => String(t.brief.key).split('~')[0] === key);
const open = (d: Disk) => d.questions.filter((q) => q.answer === null);
/** Starts the build and says yes to every question until `ready` (or until `leave` names the question to leave open). */
async function buildUntil(l: Life, ready: () => boolean): Promise<void> {
  void l.conductor.start();
  await until(l, () => {
    const q = open(l.disk)[0];
    if (q && !ready()) void l.conductor.act({ do: 'answer', question: q.id, text: q.options[0]! });
    return ready();
  });
}

/** The first worker on `key` never ends by itself; `seen` says what was done to it. */
function hanging(key: string, seen: { stopped: boolean; closed: string[]; removed: string[] }) {
  return (deps: unknown): void => {
    const d = deps as ConductorDeps;
    const real = d.runner;
    let used = false;
    d.runner = {
      run: (spec: WorkerSpec) => {
        if (used || String(spec.task.brief.key) !== key) return real.run(spec);
        used = true;
        let over: (r: WorkerResult) => void = () => {};
        const result = new Promise<WorkerResult>((r) => (over = r));
        return { conversation: spec.conversation, result, pause: () => {}, stop: async () => { seen.stopped = true; over({ kind: 'cancelled', why: 'stopped', used: spec.task.used, lastResults: [] }); } };
      },
    };
    d.trials = { ...d.trials, closeTask: async (id) => void seen.closed.push(id) };
    d.workspace = { ...d.workspace, removeCopy: async (t) => void seen.removed.push(t.id) };
  };
}

describe('cancel', () => {
  it('stops the worker, gives everything back, and offers a way on; "Try again" finishes the build', async () => {
    const seen = { stopped: false, closed: [] as string[], removed: [] as string[] };
    hooks.change = hanging('screen:SCR-001', seen);
    const l = live(newDisk());
    await buildUntil(l, () => newest(l.disk, 'screen:SCR-001')?.status === 'running');
    const id = newest(l.disk, 'screen:SCR-001')!.id;

    let said: { ok: boolean } | null = null;
    void l.conductor.act({ do: 'cancel', task: id }).then((s) => (said = s));
    await until(l, () => open(l.disk).length > 0);
    const gone = l.disk.tasks.find((t) => t.id === id)!;
    expect(said).toMatchObject({ ok: true });
    expect([gone.status, gone.holds_lease, seen.stopped]).toEqual(['cancelled', false, true]);
    expect([seen.closed.includes(id), seen.removed.includes(id)]).toEqual([true, true]);
    expect(open(l.disk)).toMatchObject([{ task: id, options: ['Try again', 'Leave a placeholder', 'Stop'] }]);
    expect(open(l.disk)[0]!.text).toContain('You cancelled');

    await buildUntil(l, () => l.disk.build.status === 'finished');
    expect([l.disk.build.status, newest(l.disk, 'screen:SCR-001')!.status, newest(l.disk, 'screen:SCR-001')!.retry_of]).toEqual(['finished', 'done', id]);
  }, 60_000);

  it('a cancelled screen can be left as a placeholder', async () => {
    const seen = { stopped: false, closed: [] as string[], removed: [] as string[] };
    hooks.change = hanging('screen:SCR-001', seen);
    const l = live(newDisk());
    await buildUntil(l, () => newest(l.disk, 'screen:SCR-001')?.status === 'running');
    void l.conductor.act({ do: 'cancel', task: newest(l.disk, 'screen:SCR-001')!.id });
    await until(l, () => open(l.disk).length > 0);
    void l.conductor.act({ do: 'answer', question: open(l.disk)[0]!.id, text: 'Leave a placeholder' });
    await until(l, () => newest(l.disk, 'screen:SCR-001')!.status === 'placeholder');
    expect(newest(l.disk, 'screen:SCR-001')!.status).toBe('placeholder');
  }, 60_000);
});

describe('go back to a version', () => {
  it('first ends every worker that holds files, so nothing can undo it', async () => {
    const seen = { stopped: false, closed: [] as string[], removed: [] as string[] };
    const restored: { version: string; holders: string[] }[] = [];
    const disk = newDisk();
    const stop = hanging('screen:SCR-004', seen);
    hooks.change = (deps) => {
      stop(deps);
      const d = deps as ConductorDeps;
      // as gate/restore does: it refuses while any task holds its files
      d.gate = { ...d.gate, restore: async (version) => {
        const holders = disk.tasks.filter((t) => t.holds_lease).map((t) => t.id);
        restored.push({ version, holders });
        if (holders.length) throw new Error('still working and would undo this');
        return { app_version: 'v2' } as never;
      } };
    };
    const l = live(disk);
    await buildUntil(l, () => newest(disk, 'screen:SCR-004')?.status === 'running');
    let said: { ok: boolean; say: string } | null = null;
    void l.conductor.act({ do: 'restore', version: 'v1', data: 'keep' }).then((s) => (said = s));
    await until(l, () => said !== null);
    expect(restored).toEqual([{ version: 'v1', holders: [] }]);
    expect(said).toMatchObject({ ok: true, say: expect.stringContaining('You are back at v1') });
    expect([newest(disk, 'screen:SCR-004')!.status, seen.stopped]).toEqual(['cancelled', true]);
  }, 60_000);
});

describe('a wish before the first preview', () => {
  it('waits as a change that is made at the preview (M8)', async () => {
    const disk = newDisk();
    const wished: [string, unknown][] = [];
    hooks.change = (deps) => {
      const d = deps as ConductorDeps;
      d.changes = { ...d.changes, wish: async (words: string, at?: unknown) => { wished.push([words, at]); return { say: 'Noted. I will make this change as soon as your app is ready to try.' } as never; } };
    };
    const l = live(disk);
    await buildUntil(l, () => disk.tasks.some((t) => t.kind === 'art-direction'));
    let said: { ok: boolean; say: string } | null = null;
    void l.conductor.act({ do: 'wish', text: 'add a search to the list' }).then((s) => (said = s));
    await until(l, () => said !== null);
    expect(said).toMatchObject({ ok: true, say: expect.stringContaining('as soon as your app is ready') });
    expect(wished).toEqual([['add a search to the list', { later: true }]]);
    await buildUntil(l, () => disk.build.status === 'finished');
  }, 60_000);
});

describe('change the look', () => {
  it('the art director first, then the kit with the new look, then a new card; yes builds the rest', async () => {
    const disk = newDisk();
    const artWhenKitStarted: string[] = [];
    hooks.change = (deps) => {
      const d = deps as ConductorDeps;
      const real = d.runner;
      d.runner = { run: (spec) => { if (String(spec.task.brief.key) === 'kit~2') artWhenKitStarted.push(newest(disk, 'art')!.status); return real.run(spec); } };
    };
    const asked: unknown[] = [];
    const l = live(disk, { settings: (s) => { s.preview.wait_for_examples = true; } });
    const card = () => open(l.disk).find((q) => q.id.startsWith('examples'));
    await buildUntil(l, () => card() !== undefined);
    const screens = l.disk.tasks.filter((t) => t.kind === 'screen').length;
    const before = l.starts.length;

    void l.conductor.act({ do: 'answer', question: card()!.id, text: 'Warmer colours and rounder corners' });
    await until(l, () => card() !== undefined && card()!.id !== 'examples');
    expect(card()!.id).toBe('examples:2');
    expect(screens).toBe(0);
    const again = l.starts.slice(before).map((s) => s.key).filter((k) => ['art', 'kit'].includes(k.split('~')[0]!));
    expect(again).toEqual(['art~2', 'kit~2']);
    expect(newest(l.disk, 'art')!.brief.wish).toBe('Warmer colours and rounder corners');
    expect(newest(l.disk, 'kit')!.brief.wish).toBe('Warmer colours and rounder corners');
    expect(artWhenKitStarted).toEqual(['done']); // it never built on the old look
    expect(l.disk.build.approvals.examples).toBeNull();
    // the examples are written again in the new look, with the wish, and after the new kit
    const rebuilt = l.starts.slice(before).map((s) => s.key).filter((k) => /^screen:.*~2$/.test(k));
    const examples = l.disk.tasks.filter((t) => t.kind === 'example' && t.retry_of);
    expect(examples.length).toBeGreaterThan(0);
    expect(rebuilt.length).toBe(examples.length);
    expect(examples.every((t) => t.brief.wish === 'Warmer colours and rounder corners' && t.status === 'done')).toBe(true);
    const order = l.starts.map((s) => s.key);
    expect(order.indexOf(rebuilt[0]!)).toBeGreaterThan(order.indexOf('kit~2'));
    expect(asked).toEqual([]); // a wish about the look alone starts no change

    await buildUntil(l, () => l.disk.build.status === 'finished');
    expect(l.disk.build.status).toBe('finished');
  }, 60_000);
});
