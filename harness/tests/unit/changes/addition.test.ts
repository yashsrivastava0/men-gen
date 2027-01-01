/**
 * A new piece of the book into a built app, as one change (design 2.13, steps 5 and 6). The app model, intake, the
 * command, the change pipeline and the gate's apply step are the real ones; workers, workspace and gate are stand-ins.
 */
import { cp, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import { ADDITION_WISH, createAdditions, KEEP_MINE, USE_PLAN, waiting } from '../../../src/changes/addition/index.ts';
import { createChanges } from '../../../src/changes/index.ts';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import type { AppModel, ModelOp, TaskRecord, UserAction } from '../../../src/contracts/index.ts';
import { exists } from '../../../src/core/index.ts';
import { applyTask } from '../../../src/gate/steps/apply-task.ts';
import type { GateDeps } from '../../../src/gate/types.ts';
import { additionModels } from '../../../src/intake/addition.ts';
import { additionFolder, both, BREAD, bread, breadHash, newField, newScreen, type Records } from '../intake/addition-folder.ts';
import { config as intake } from '../intake/fakes.ts';
import { world } from './fakes.ts';

/** Morning Bread as it was built: the book kept with the app, and its model. */
async function builtApp() {
  const w = await world();
  const bookHash = await breadHash();
  const answers = { country: 'DE', currency: 'EUR' };
  Object.assign(w.state.build(), { book_hash: bookHash, answers });
  await mkdir(join(w.paths.live, 'spec'), { recursive: true });
  await cp(join(BREAD, 'records.json'), join(w.paths.live, 'spec', 'records.json'));
  const models = createAppModelStore();
  w.deps.models = models;
  const convert = (folders: string[]) => additionModels({ book: join(w.paths.live, 'spec'), additions: folders, bookHash, answers, paths: w.paths, config: intake });
  const base = (await convert([])).before;
  await models.save(w.paths.live, base);
  const service = createChanges({ ...w.deps, additions: createAdditions(w.deps, convert) });

  const seen: Partial<TaskRecord>[] = [];
  /** plays the conductor until nothing moves */
  async function drive() {
    for (let i = 0; i < 12; i += 1) {
      for (const t of await service.tick()) { seen.push(t); await w.add({ ...t, status: 'done' }); }
      await w.settleDown();
      await service.idle();
    }
  }
  const lines: string[] = [];
  const harness = {
    paths: w.paths, config: intake, close: async () => {},
    state: { ...w.state, hasBuild: () => true, flush: async () => {}, subscribe: () => () => {} },
    conductor: {
      start: drive,
      act: async (a: UserAction) => { if (a.do === 'wish') await service.wish(a.text); return { ok: true, say: '' }; },
      snapshot: () => ({ build: { ...w.state.build(), status: 'finished' }, changes: w.state.changes(), questions: [], phases: [], tasks: [], honest: { unproven: [] } }),
    },
  } as unknown as Harness;
  const ctx = { out: (l: string) => lines.push(l), err: (l: string) => lines.push(l), env: {}, buildsDir: dirname(w.paths.root), compose: async () => harness, onInterrupt: () => () => {} } as unknown as CliContext;
  const temp = dirname(w.paths.root);
  const addition = (records: Records, replaces: string[] = [], hash = bookHash) => additionFolder(temp, { bookHash: hash, records, replaces });
  const add = (folder: string) => run(['add', 'app', folder], ctx);
  // the stand-in state keeps changes and questions untyped
  const change = () => w.state.changes().at(-1) as unknown as { wish: string; status: string; say: string; after_version: string | null };
  async function answer(say: string) {
    const q = w.state.questions().at(-1) as unknown as object;
    await w.state.saveQuestion({ ...q, answer: say } as never);
    await drive();
  }
  /** a change the user made earlier */
  async function userDid(ops: Omit<ModelOp, 'why'>[]) {
    const done = models.apply(base, ops.map((o) => ({ ...o, why: 'the user' }) as ModelOp), { actor: 'editor', by: 'chg_old', add_only: false, user_change: true });
    if (!done.ok) throw new Error(done.why);
    await models.save(w.paths.live, done.model);
  }
  const published = () => w.state.task(w.submitted.at(-1)!);
  return { w, models, base, service, drive, seen, lines, addition, add, change, answer, userDid, published };
}
type App = Awaited<ReturnType<typeof builtApp>>;

/** the gate's own step that puts a task's operations onto the published app */
async function atTheGate(app: App, task: TaskRecord): Promise<{ kind: string; model?: AppModel; why?: string }> {
  const { w, models } = app;
  const d = { paths: w.paths, models, clock: w.clock, state: w.state, generators: w.deps.generators, workspace: w.deps.workspace } as unknown as GateDeps;
  return applyTask(d, { ...task, files: [] }, await models.load(w.paths.live), 'c1', 2);
}

const title = async (text: string): Promise<Records> => {
  const word = (await bread()).words.find((x) => x.key === 'my_phone_number.title')!;
  return { words: [{ ...word, text }] };
};

describe('adding a new piece of the book to a built app', { timeout: 60_000 }, () => {
  it('a new screen and a new field reach the app model as one change and one version', async () => {
    const app = await builtApp();
    const folder = await app.addition(both(await newScreen(), await newField()), ['ENT-001']);
    expect(await app.add(folder)).toBe(0);

    expect(app.w.state.changes()).toHaveLength(1);
    expect(app.change()).toMatchObject({ wish: ADDITION_WISH, status: 'done', after_version: 'v2' });
    expect(app.change().say).toContain('v2 is ready. I am adding what the new plan brings: the screen “Note for the bag” and “bag note” of Order.');
    expect(app.w.submitted).toHaveLength(1);
    expect(app.seen.map((t) => t.brief!.stage)).toContain('tests'); // the usual stages of a change, not a way of its own
    expect(app.seen.some((t) => t.role === 'test-writer' && t.screen === 'SCR-031')).toBe(true);

    const gate = await atTheGate(app, app.published());
    expect(gate.why).toBeUndefined();
    const screen = gate.model!.screens['SCR-031']!;
    const planned = app.base.screens['SCR-004']!; // the new screen is a copy of this one
    expect(screen.title).toBe('Note for the bag');
    expect(Object.keys(screen.parts)).toHaveLength(Object.keys(planned.parts).length);
    expect(Object.keys(screen.tests)).toHaveLength(Object.keys(planned.tests).length);
    expect(screen.layouts[screen.layout]!.zones).toHaveLength(planned.layouts[planned.layout]!.zones.length);
    expect(gate.model!.things['Order']!.fields['bag_note']).toMatchObject({ type: 'text' });
    expect(gate.model!.words['en']!['bag_note.title']!.text).toBe('My phone number');
    // an editor may not give the book's IDs, which is why the change's own task is not an editor's
    expect((await atTheGate(app, { ...app.published(), role: 'editor' })).kind).toBe('conflict');

    // the addition is now part of the app, so the same folder brings nothing
    await app.models.save(app.w.paths.live, gate.model!);
    expect(await app.add(folder)).toBe(0);
    expect(app.change()).toMatchObject({ status: 'done', after_version: null, say: expect.stringContaining('nothing to add') });
    expect(app.w.submitted).toHaveLength(1);
  });

  it('new data, a rule and an example entry arrive too, and what cannot be built from it is said', async () => {
    const app = await builtApp();
    const book = await bread();
    const closed = book.things.find((t) => t.name === 'ClosedPeriod')!;
    const holiday = { ...closed, id: 'ENT-010', name: 'Holiday', label: 'Holiday', fields: closed.fields.map((f) => ({ ...f, id: f.id.replace(closed.id, 'ENT-010') })) };
    const loaf = book.pretend.find((p) => p.thing === 'Bread')!;
    await app.add(await app.addition({
      things: [holiday],
      rules: [{ ...book.rules[0]!, id: 'RUL-990', text: 'A holiday is shown a week before.', from_lines: [] }],
      pretend: [{ ...loaf, values: { ...loaf.values, id: 'bread-990', name: 'Rye' } }],
      paths: [{ ...book.paths[0]!, id: 'FLW-090' }], // its screens were never written
    }));
    expect(app.change()).toMatchObject({ status: 'done', say: expect.stringContaining('Not built from it: the journey FLW-090') });
    const gate = await atTheGate(app, app.published());
    expect(gate.why).toBeUndefined();
    expect(gate.model!.things['Holiday']).toBeDefined();
    expect(gate.model!.rules['RUL-990']).toMatchObject({ text: 'A holiday is shown a week before.' });
    expect(gate.model!.demo.rows.some((r) => r.values['id'] === 'bread-990')).toBe(true);
  });

  it('after an undo the same folder is brought in again', async () => {
    const app = await builtApp();
    const folder = await app.addition(await newScreen());
    await app.add(folder);
    await app.service.wish('undo');
    await app.drive();
    await app.answer('Keep what is saved now');
    expect(app.change()).toMatchObject({ status: 'done' });
    await app.add(folder);
    expect(app.change()).toMatchObject({ wish: ADDITION_WISH, status: 'done', say: expect.stringContaining('Note for the bag') });
    expect(app.published().model_ops.some((o) => o.op === 'screen.add')).toBe(true);
  });

  it('a folder written for another book is refused before anything happens', async () => {
    const app = await builtApp();
    expect(await app.add(await app.addition(await newScreen(), [], 'f'.repeat(64)))).toBe(6);
    expect(app.lines.join('\n')).toContain('written for another book');
    expect(app.w.state.changes()).toEqual([]);
    expect(await exists(waiting(app.w.paths))).toBe(false);
  });

  it('what the user changed stays, where the new plan does not touch it', async () => {
    const app = await builtApp();
    await app.userDid([{ op: 'word.set_text', key: 'my_phone_number.title', text: 'My mobile' }]);
    await app.add(await app.addition(await newScreen()));
    expect(app.w.state.questions()).toEqual([]);
    const gate = await atTheGate(app, app.published());
    expect(gate.model!.words['en']!['my_phone_number.title']!.text).toBe('My mobile');
    expect(gate.model!.screens['SCR-031']).toBeDefined();
  });

  it.each([
    [KEEP_MINE, 'My mobile'],
    [USE_PLAN, 'Your number'],
  ])('asks where the new plan would undo the user’s change: %s', async (say, text) => {
    const app = await builtApp();
    await app.userDid([{ op: 'word.set_text', key: 'my_phone_number.title', text: 'My mobile' }]);
    await app.add(await app.addition(both(await newScreen(), await title('Your number')), ['my_phone_number.title']));
    expect(app.change().status).toBe('asking');
    expect(app.w.state.questions().at(-1)).toMatchObject({ options: [KEEP_MINE, USE_PLAN, 'Leave it as it is'], text: expect.stringContaining('“My mobile”') });
    expect(app.w.submitted).toEqual([]);
    await app.answer(say);
    expect(app.change()).toMatchObject({ status: 'done', after_version: 'v2' });
    const gate = await atTheGate(app, app.published());
    expect(gate.model!.words['en']!['my_phone_number.title']!.text).toBe(text);
    expect(gate.model!.screens['SCR-031']).toBeDefined();
  });

  it('"leave it as it is" takes nothing of the new plan in', async () => {
    const app = await builtApp();
    await app.userDid([{ op: 'word.set_text', key: 'my_phone_number.title', text: 'My mobile' }]);
    await app.add(await app.addition(await title('Your number'), ['my_phone_number.title']));
    await app.answer('Leave it as it is');
    expect(app.change()).toMatchObject({ status: 'cancelled', after_version: null });
    expect(app.w.submitted).toEqual([]);
  });

  it('does not bring back what the user took out, and says so', async () => {
    const app = await builtApp();
    await app.userDid([{ op: 'element.remove', screen: 'SCR-004', kind: 'part', name: 'SCR-004.who_sees_it' }]);
    const works = (await bread()).works.find((x) => x.id === 'SCR-004')!;
    const changed = { ...works, parts: works.parts.map((p) => (p.id === 'SCR-004.who_sees_it' ? { ...p, what: 'Who can see the number.' } : p)) };
    await app.add(await app.addition(both({ works: [changed] }, await newScreen()), ['SCR-004']));
    expect(app.w.state.questions().at(-1)).toMatchObject({ options: [KEEP_MINE, 'Leave it as it is'] });
    await app.answer(KEEP_MINE);
    expect(app.published().model_ops.some((o) => o['name'] === 'SCR-004.who_sees_it')).toBe(false);
  });

  it('holds the change and names the record when no step can do it', async () => {
    const app = await builtApp();
    const part = (await bread()).components[0]!;
    const code = await app.add(await app.addition(both(await newScreen(), { components: [{ ...part, job: 'Something else.' }] }), [part.id]));
    expect(code).toBe(6);
    expect(app.change()).toMatchObject({ status: 'held', say: expect.stringContaining(`(components.${part.name}.job)`) });
    expect(app.w.copies).toEqual([]);
    expect(app.w.submitted).toEqual([]);
  });
});
