/**
 * Change requests on the gym book with the practice workers: the real app model, the real change service, the practice
 * writers in the place of the workers. Small stand-ins for git and the gate. It shows what a change writes, not that the
 * app builds: the real gate is `tests/integration`.
 */
import { cp, mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import { ADDITION_WISH, createAdditions, stageAddition } from '../../../src/changes/addition/index.ts';
import { createChanges } from '../../../src/changes/index.ts';
import { lintTests } from '../../../src/checks/tests-lint.ts';
import { practiceAnswers } from '../../../src/compose/practice/index.ts';
import type { AppModel, ModelOp, TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { additionModels } from '../../../src/intake/addition.ts';
import { readBook, runIntake } from '../../../src/intake/index.ts';
import { config, machine } from '../intake/fakes.ts';
import { task as todo } from '../practice/models.ts';
import { world } from './fakes.ts';

const GYM = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');
const BOX = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');
/** one new screen, "How booking works", opened by a new button on the profile: what `add <app> <folder>` takes */
const MORE = resolve(import.meta.dirname, '../../fixtures/gym-add-booking-rules');
const store = createAppModelStore();
let gym: AppModel;
const modelOf = async (book: string): Promise<AppModel> => {
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'wishes-intake-')), 'app');
  return (await runIntake({ bookDir: book, paths, config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true }, machine)).model!;
};
beforeAll(async () => { gym = await modelOf(GYM); });

const files = async (dir: string): Promise<string[]> => (await readdir(dir, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)));
const text = (path: string): Promise<string> => readFile(path, 'utf8').catch(() => '');

/** The gym app as after its first preview, and a change service whose workers are the practice ones. */
async function gymWorld(book = GYM, app: AppModel = gym) {
  const w = await world({ gate: async (task) => { await publish(task); return {}; } });
  const deps = w.deps as unknown as { models: typeof store; workspace: Record<string, (...args: never[]) => unknown> };
  deps.models = store;
  await store.save(w.paths.live, app);
  for (const screen of Object.keys(app.screens)) { // the screens of the first preview, as the practice screen worker wrote them
    for (const f of practiceAnswers(app, todo({ role: 'screen', kind: 'screen', screen })).files) await w.put(w.paths.live, f.path, f.content);
  }
  const copyDir = (id: string): string => join(w.paths.work, id);
  deps.workspace['makeCopy'] = (async (t: TaskRecord) => { await cp(w.paths.live, copyDir(t.id), { recursive: true }); return copyDir(t.id); }) as never;
  deps.workspace['changedPaths'] = (async (copy: string) => {
    const out: { path: string; action: 'write' }[] = [];
    for (const path of await files(copy)) if (await text(join(copy, path)) !== await text(join(w.paths.live, path))) out.push({ path, action: 'write' });
    return out;
  }) as never;
  /** the gate: the operations on the newest model, and the files of the change */
  async function publish(task: TaskRecord): Promise<void> {
    const model = await store.load(w.paths.live);
    // as the gate does: the holder of an addition is not an editor, so its operations are code's own
    const made = task.model_ops.length ? store.apply(model, task.model_ops, { actor: task.role === 'editor' ? 'editor' : 'code', by: task.change!, add_only: false, user_change: true }) : { ok: true as const, model };
    if (!made.ok) throw new Error(made.why);
    for (const f of task.files) {
      await mkdir(dirname(join(w.paths.live, f.path)), { recursive: true });
      await cp(join(copyDir(task.change!), f.path), join(w.paths.live, f.path));
    }
    await store.save(w.paths.live, made.model);
  }
  /** one practice worker: its files and operations go into the change's copy, as `judge` lets a passing task in */
  async function work(part: Partial<TaskRecord>): Promise<void> {
    const task = await w.add({ ...part, status: 'running' });
    const copy = String(task.brief['change_copy']);
    const made = practiceAnswers(await store.load(copy), task, await store.load(w.paths.live));
    if (made.cannot) throw new Error(made.cannot.explanation);
    if (made.modelOps.length) {
      const applied = store.apply(await store.load(copy), made.modelOps as ModelOp[], { actor: 'editor', by: task.change!, add_only: false, user_change: true });
      if (!applied.ok) throw new Error(applied.why);
      await store.save(copy, applied.model);
    }
    for (const f of made.files) {
      await mkdir(dirname(join(copy, f.path)), { recursive: true });
      await writeFile(join(copy, f.path), f.content);
    }
    // the gate's own reading of the tests: every ID on a sheet, every test names a book line
    if (task.role === 'test-writer') expect(await lintTests(copy, await store.load(copy), task.screen, null)).toEqual([]);
    await w.state.saveTask({ ...task, status: 'done', model_ops: made.modelOps, files: made.files.map((f) => ({ path: f.path, action: 'write' as const, sha256: null })) });
  }
  const { bookHash } = await readBook(book, 20_000_000);
  const answers = { country: 'DE', currency: 'EUR' };
  Object.assign(w.state.build(), { book_hash: bookHash, answers });
  await cp(join(book, 'records.json'), join(w.paths.live, 'spec', 'records.json'), { recursive: true });
  const convert = (additions: string[]) => additionModels({ book: join(w.paths.live, 'spec'), additions, bookHash, answers, paths: w.paths, config });
  const service = createChanges({ ...w.deps, additions: createAdditions(w.deps, convert) });
  const roles: string[] = [];
  const asked: string[] = []; // the wishes that put a question first
  async function ask(wish: string): Promise<{ status: string; say: string; after_version: string | null; id: string }> {
    await service.wish(wish);
    for (let i = 0; i < 12; i += 1) {
      for (const t of await service.tick()) { roles.push(`${t.role}:${t.screen ?? t.brief!['stage']}`); await work(t); }
      const q = w.state.questions().at(-1) as unknown as { id: string; options: string[]; answer: string | null } | undefined;
      if (q && q.answer === null) { asked.push(wish); await w.state.saveQuestion({ ...q, answer: q.options[0]! } as never); }
      await w.settleDown();
      await service.idle();
    }
    return w.state.changes().at(-1) as unknown as { status: string; say: string; after_version: string | null; id: string };
  }
  const live = (path: string) => text(join(w.paths.live, path));
  return { w, service, ask, live, roles, asked, model: () => store.load(w.paths.live) };
}

describe('change requests on the gym book with the practice workers', { timeout: 60_000 }, () => {
  it('words: the text changes, a test looks for it, a new version', async () => {
    const g = await gymWorld();
    expect(await g.ask('change "Classes this week" to "Classes for this week"')).toMatchObject({ status: 'done', after_version: 'v2' });
    expect((await g.model()).words['en']!['week.title']!.text).toBe('Classes for this week');
    expect(await g.live('tests/SCR-002/screen.spec.ts')).toContain('await expect(phone.id(\'SCR-002.title\')).toContainText(\'Classes for this week\');');
  });

  it('a new field: the model, the call, the screen and a test that asks for the new line', async () => {
    const g = await gymWorld();
    expect(await g.ask('add a "Coach note" field to the gym class')).toMatchObject({ status: 'done', after_version: 'v2' });
    const model = await g.model();
    expect(Object.keys(model.things['GymClass']!.fields)).toContain('coach_note');
    expect(Object.keys(model.screens['SCR-003']!.parts)).toContain('SCR-003.coach_note');
    expect(g.roles).toEqual(['editor:shape', 'test-writer:SCR-003', 'editor:screens']);
    expect(await g.live('frontend/screens/SCR-003/Screen.tsx')).toContain('coach_note');
    expect(await g.live('shared/calls/classes/getClass.ts')).toContain('coach_note');
    expect(await g.live('tests/SCR-003/screen.spec.ts')).toContain('await expect(phone.id(\'SCR-003.coach_note\')).toBeAttached();');
  });

  it('a removal: the button leaves the screen and a test says it is gone', async () => {
    const g = await gymWorld();
    expect(await g.ask('remove the "Sign out" button')).toMatchObject({ status: 'done', after_version: 'v2' });
    expect(Object.keys((await g.model()).screens['SCR-007']!.actions)).not.toContain('SCR-007.sign_out');
    expect(await g.live('frontend/screens/SCR-007/Screen.tsx')).not.toContain('SCR-007.sign_out');
    expect(await g.live('tests/SCR-007/screen.spec.ts')).toContain('await expect(phone.id(\'SCR-007\')).not.toContainText(\'Sign out\');');
  });

  it('a removal of a button that says something after the press takes that sentence with it', async () => {
    const g = await gymWorld(BOX, await modelOf(BOX));
    expect(await g.ask('remove the "Copy our address" button')).toMatchObject({ status: 'done', after_version: 'v2' });
    const model = await g.model();
    expect(Object.keys(model.screens['SCR-018']!.actions)).not.toContain('SCR-018.copy_address');
    expect(Object.keys(model.words['en']!).filter((k) => k.startsWith('me_show.copy_address'))).toEqual([]);
    expect(await g.live('frontend/screens/SCR-018/Screen.tsx')).not.toContain('copy_address');
  });

  it('a look: the corners, with no worker at all', async () => {
    const g = await gymWorld();
    const before = (await g.model()).look!.corner as number;
    expect(await g.ask('make the corners rounder')).toMatchObject({ status: 'done', after_version: 'v2' });
    expect((await g.model()).look!.corner).toBe(before + 8);
    expect(g.roles).toEqual([]);
  });

  it('a new screen from the planning step, through `add`: the screen, the button that opens it, and their tests', async () => {
    const g = await gymWorld();
    await stageAddition(g.w.paths, MORE);
    expect(await g.ask(ADDITION_WISH)).toMatchObject({ status: 'done', after_version: 'v2' });
    const model = await g.model();
    expect(model.screens['SCR-009']!.title).toBe('How booking works');
    expect(Object.keys(model.screens['SCR-007']!.actions)).toContain('SCR-007.booking_rules');
    expect(await g.live('frontend/screens/SCR-009/Screen.tsx')).toContain('SCR-009.back_to_profile');
    expect(await g.live('frontend/screens/SCR-007/Screen.tsx')).toContain('SCR-007.booking_rules');
    expect(await g.live('tests/SCR-007/screen.spec.ts')).toContain('await expect(phone.id(\'SCR-007.booking_rules\')).toBeAttached();');
    expect(await g.live('tests/SCR-009/screen.spec.ts')).toContain('SCR-009');
  });

  it('what the practice workers cannot read makes no version and says so', async () => {
    const g = await gymWorld();
    expect(await g.ask('show how long each class takes')).toMatchObject({ status: 'held', after_version: null, say: expect.stringContaining('no new version') });
  });

  it('five changes one after another (the fifth through `add`), each a version, then back to the first', async () => {
    const g = await gymWorld();
    for (const [i, wish] of ['change "Classes this week" to "Classes for this week"', 'make the corners rounder', 'add a "Coach note" field to the gym class', 'remove the "Sign out" button'].entries()) {
      expect(await g.ask(wish), wish).toMatchObject({ status: 'done', after_version: `v${i + 2}` });
    }
    await stageAddition(g.w.paths, MORE);
    expect(await g.ask(ADDITION_WISH)).toMatchObject({ status: 'done', after_version: 'v6' });
    const model = await g.model(); // every change is still there, on top of the ones before; the removed button stays removed
    expect([model.words['en']!['week.title']!.text, model.look!.corner, Object.keys(model.screens['SCR-003']!.parts).includes('SCR-003.coach_note'), Object.keys(model.screens['SCR-007']!.actions).sort()])
      .toEqual(['Classes for this week', (gym.look!.corner as number) + 8, true, ['SCR-007.booking_rules', 'SCR-007.open_settings']]);
    expect(g.asked).toEqual([]);
    await g.service.wish('go back to v1');
    for (let i = 0; i < 6; i += 1) {
      await g.service.tick();
      const q = g.w.state.questions().at(-1) as unknown as { id: string; options: string[]; answer: string | null };
      if (q.answer === null) await g.w.state.saveQuestion({ ...q, answer: 'Keep what I added' } as never);
      await g.w.settleDown();
      await g.service.idle();
    }
    expect(g.w.state.changes().at(-1)).toMatchObject({ status: 'done', after_version: 'v7' });
  });
});
