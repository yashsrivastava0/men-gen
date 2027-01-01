/** A build begun with another builder or another book is not simply continued (design 4.14, "Changed harness, book or runtime"). */
import { cp, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { BuildRecord, TaskRecord } from '../../../src/contracts/index.ts';
import { composeHarness } from '../../../src/compose/index.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { HARNESS_ROOT, currentVersions, newId } from '../../../src/core/index.ts';
import { drive, live, newDisk, play, type Disk } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

const SAME: BuildRecord['versions'] = { harness: '1', runtime: '1', template: '1', node: '24.1.0' };
const builtWith = (versions: BuildRecord['versions'], bookHash = 'h') => (deps: unknown): void => void ((deps as ConductorDeps).builtWith = async () => ({ versions, bookHash }));

/** A build that "died" while screens were being made. */
async function halfBuilt(): Promise<Disk> {
  hooks.change = builtWith(SAME);
  const disk = newDisk();
  const l = live(disk);
  void l.conductor.start();
  for (let i = 0; i < 3000 && !disk.tasks.some((t) => t.kind === 'example' && t.status === 'running'); i += 1) {
    const q = disk.questions.find((x) => x.answer === null);
    if (q) void l.conductor.act({ do: 'answer', question: q.id, text: q.options[0]! });
    for (let k = 0; k < 4; k += 1) await new Promise((r) => setImmediate(r));
    if (i % 50 === 49) await new Promise((r) => setTimeout(r, 5));
    await l.clock.advance(1000);
  }
  expect(disk.build.versions).toEqual(SAME); // recorded while nothing was built
  return structuredClone(disk);
}
const openTasks = (d: Disk): TaskRecord[] => d.tasks.filter((t) => !['done', 'placeholder', 'failed', 'cancelled'].includes(t.status));

describe('the builder or the book changed under a build', () => {
  it.each([
    ['a newer harness', { ...SAME, harness: '2' }, 'h', 'The builder was updated'],
    ['another runtime', { ...SAME, runtime: '2' }, 'h', 'The builder was updated'],
    ['a changed book', SAME, 'other', 'The book of this build changed'],
  ])('%s: open work is blocked, nothing starts, resume is refused, moving over goes on', async (_name, versions, hash, says) => {
    const disk = await halfBuilt();
    disk.build.book_hash = 'h';
    const open = openTasks(disk).length;
    expect(open).toBeGreaterThan(0);
    hooks.change = builtWith(versions, hash);
    const l = live(disk);
    await drive(l, l.conductor.start());
    expect([disk.build.status, l.starts.length]).toEqual(['paused', 0]);
    expect(disk.build.paused_because).toContain(says);
    expect(openTasks(disk).map((t) => [t.status, t.holds_lease, t.brief.blocked_by])).toEqual(Array.from({ length: open }, () => ['blocked', false, 'versions']));

    let said: { ok: boolean; say: string } | null = null;
    await drive(l, l.conductor.act({ do: 'resume' }).then((s) => (said = s)));
    expect(said).toMatchObject({ ok: false, say: expect.stringContaining(says) });
    expect(l.starts).toEqual([]);

    const conversations = new Map(openTasks(disk).map((t) => [t.id, t.conversations.length]));
    await drive(l, l.conductor.act({ do: 'move-over' }).then((s) => (said = s)));
    expect(said).toMatchObject({ ok: true });
    await play(l);
    expect([disk.build.status, disk.build.versions, disk.build.book_hash]).toEqual(['finished', versions, hash]);
    for (const [id, before] of conversations) expect(disk.tasks.find((t) => t.id === id)!.conversations.length).toBeGreaterThanOrEqual(before);
  }, 120_000);

  it('after the move a worker with files hears how the work stands', async () => {
    const disk = await halfBuilt();
    const begun = openTasks(disk).find((t) => t.status === 'running')!;
    Object.assign(begun, { copy: begun.copy ?? '/copy', files: [{ path: 'frontend/screens/x/Screen.tsx', action: 'write', sha256: null }] });
    Object.assign(begun.brief, { handover: 'an old one' });
    const told = new Map<string, string | undefined>();
    hooks.change = (deps) => {
      builtWith({ ...SAME, harness: '2' })(deps);
      const d = deps as ConductorDeps;
      const { build } = d.context;
      d.context = { ...d.context, build: async (task, o) => { if (!told.has(task.id)) told.set(task.id, o.handover); return build(task, o); } };
    };
    const l = live(disk);
    await drive(l, l.conductor.act({ do: 'move-over' }));
    await play(l);
    expect(told.get(begun.id)).toBe('handover'); // written anew from the conversation that ended, not the old one
  }, 120_000);

  it('the yes counts before the build has started, which is when the command line says it', async () => {
    const disk = await halfBuilt();
    let moves = 0;
    hooks.change = (deps) => {
      builtWith({ ...SAME, harness: '2' })(deps);
      (deps as ConductorDeps).gate.moveTemplate = async () => { moves += 1; return { ok: true, say: '' }; };
    };
    const l = live(disk);
    let said: { ok: boolean; say: string } | null = null;
    // the order of cli/drive: move over, resume, start
    const first = l.conductor.act({ do: 'move-over' }).then((s) => (said = s));
    const second = l.conductor.act({ do: 'resume' });
    await drive(l, Promise.all([first, second]));
    expect(said).toMatchObject({ ok: true });
    await play(l);
    expect([disk.build.status, disk.build.versions.harness, moves]).toEqual(['finished', '2', 1]);
  }, 120_000);

  it('when the newer template cannot be taken over, the pause stays and says why', async () => {
    const disk = await halfBuilt();
    hooks.change = (deps) => {
      builtWith({ ...SAME, harness: '2' })(deps);
      (deps as ConductorDeps).gate.moveTemplate = async () => ({ ok: false, say: 'The runtime does not fit this app.' });
    };
    const l = live(disk);
    await drive(l, l.conductor.start());
    const open = openTasks(disk).map((t) => t.status);
    let said: { ok: boolean; say: string } | null = null;
    await drive(l, l.conductor.act({ do: 'move-over' }).then((s) => (said = s)));
    expect(said).toMatchObject({ ok: false, say: expect.stringContaining('The runtime does not fit this app.') });
    expect([disk.build.status, disk.build.versions, l.starts.length]).toEqual(['paused', SAME, 0]);
    expect(disk.build.paused_because).toContain('The runtime does not fit this app.');
    expect(openTasks(disk).map((t) => t.status)).toEqual(open);
    await drive(l, l.conductor.act({ do: 'resume' }).then((s) => (said = s)));
    expect(said).toMatchObject({ ok: false });
  }, 120_000);

  it('the same builder and book, or only a newer patch of node, go on as usual', async () => {
    const disk = await halfBuilt();
    disk.build.book_hash = 'h';
    hooks.change = builtWith({ ...SAME, node: '24.9.0' });
    const l = live(disk);
    await play(l);
    expect(disk.build.status).toBe('finished');
  }, 120_000);

  it.each([
    ['a repaired template file is taken when asked for', { ok: true, say: '' }, { ok: true, say: 'The build goes on with the builder of today.' }],
    ['nothing new is said', { ok: true, say: '', nothing: true }, { ok: false, say: 'Nothing has changed since this build began.' }],
    ['what does not fit does not stop the build', { ok: false, say: 'It does not fit.' }, { ok: false, say: 'I did not move this build over. It does not fit. It goes on with the files it has.' }],
  ])('with the same versions: %s', async (_name, moved, says) => {
    const disk = await halfBuilt();
    hooks.change = (deps) => {
      builtWith(SAME)(deps);
      (deps as ConductorDeps).gate.moveTemplate = async () => moved;
    };
    const l = live(disk);
    let said: { ok: boolean; say: string } | null = null;
    await drive(l, l.conductor.act({ do: 'move-over' }).then((s) => (said = s)));
    expect(said).toEqual(says);
    await play(l);
    expect(disk.build.status).toBe('finished');
  }, 120_000);

  it('the versions move when what builds the app moves', async () => {
    const root = await mkdtemp(join(tmpdir(), 'root-'));
    for (const file of ['package.json', 'template/package.json', 'template/pnpm-lock.yaml', 'template/runtime/contract.ts', 'template/runtime/api-sheet.txt']) {
      await mkdir(dirname(join(root, file)), { recursive: true });
      await cp(join(HARNESS_ROOT, file), join(root, file));
    }
    const before = await currentVersions(root);
    expect(before).toEqual(await currentVersions());
    await writeFile(join(root, 'template/runtime/api-sheet.txt'), 'another surface');
    const after = await currentVersions(root);
    expect([after.runtime === before.runtime, after.template, after.harness]).toEqual([false, before.template, before.harness]);
  });

  it('the composed harness looks, on the real records', async () => {
    hooks.change = () => {};
    const dir = await mkdtemp(join(tmpdir(), 'moved-'));
    await mkdir(join(dir, 'book'));
    await writeFile(join(dir, 'book', 'records.json'), '{}');
    const harness = await composeHarness({ buildsDir: join(dir, 'builds'), app: 'demo', env: { LLM_MODE: 'practice' } });
    try {
      const at = new Date().toISOString();
      await harness.state.saveBuild({
        id: newId('bld'), app: 'demo', name: 'Demo', phase: '4', status: 'running', paused_because: null, book_dir: join(dir, 'book'), book_hash: 'what it was',
        app_version: 'v0', shared_revision: 0, answers: { country: 'DE', currency: 'EUR' }, approvals: { examples: at, preview1: null, preview2: null }, store: 'memory',
        versions: { harness: '0.0.1', runtime: 'old', template: 'old', node: process.versions.node }, created: at, updated: at,
      });
      await harness.conductor.start();
      expect(harness.state.build().status).toBe('paused');
      expect(harness.state.build().paused_because).toMatch(/builder was updated.*book of this build changed.*--move-over/);
    } finally {
      await harness.close();
    }
  }, 60_000);
});
