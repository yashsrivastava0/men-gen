import { describe, expect, it } from 'vitest';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { loadPlan } from '../../../src/changes/wishes/plan-file.ts';
import { createChanges } from '../../../src/changes/index.ts';
import { aboutLook, parse, vague } from '../../../src/changes/wishes/read-wish.ts';
import { smallModel, world } from './fakes.ts';

type World = Awaited<ReturnType<typeof world>>;
const only = (w: World, i = 0) => w.state.changes()[i] as unknown as { id: string; status: string; say: string; after_version: string | null; proven: string };
async function answer(w: World, say: string) {
  const q = w.state.questions().at(-1) as unknown as { id: string; options: string[]; answer: string | null };
  await w.state.saveQuestion({ ...q, answer: say } as never);
}
/** Plays the conductor: takes the tasks, finishes them, ticks on. The publication runs in the background, so it is waited for. */
async function drive(w: World, service: ReturnType<typeof createChanges>, seen: Partial<TaskRecord>[] = []) {
  for (let i = 0; i < 12; i += 1) {
    const tasks = await service.tick();
    for (const t of tasks) await w.add({ ...t, status: 'done' });
    seen.push(...tasks);
    await w.settleDown();
    await service.idle();
  }
  return seen;
}

describe('wishes', { timeout: 60_000 }, () => { // many small files; slow on a busy disk
  it('words: one question, code changes the text, tests first, one publication, a new version', async () => {
    const w = await world();
    const service = createChanges(w.deps);
    await service.wish('call the button "Save this box"', { screen: 'SCR-001', element: 'SCR-001.save' });
    expect(await drive(w, service)).toEqual([]);
    expect(only(w).status).toBe('asking');
    await answer(w, 'Everywhere the app says it');
    const seen = await drive(w, service);
    expect(seen.map((t) => t.role)).toEqual(['test-writer']); // no editor, no screen worker
    expect(w.submitted).toHaveLength(1);
    expect(w.state.task(w.submitted[0]!)).toMatchObject({ brief: { by_code: true, publish: true }, model_ops: [{ key: 'SCR-001.save', text: 'Save this box' }, { key: 'SCR-002.save' }] });
    expect(only(w)).toMatchObject({ status: 'done', after_version: 'v2', proven: 'test' });
    expect(w.state.questions()).toHaveLength(1);
    const note = await w.read(`${w.paths.work}/${only(w).id}/shared/changes/${only(w).id}.json`);
    expect(JSON.parse(note)).toMatchObject({ kind: 'user_wish' });
    expect(w.says.some((s) => s.from === 'harness' && /SCR-|testID|model_op/.test(s.text))).toBe(false);
  });
  it('data: shared parts, then tests, then the screens, and the gate only once', async () => {
    const w = await world();
    const service = createChanges(w.deps);
    await service.wish('show how long each task takes');
    const seen = await drive(w, service);
    expect(seen.map((t) => [t.role, t.brief!.stage])).toEqual([['editor', 'shape'], ['test-writer', 'tests'], ['editor', 'screens']]);
    expect(seen.every((t) => t.change === only(w).id && t.brief!.change_copy)).toBe(true);
    expect(w.submitted).toHaveLength(1);
    expect(only(w).status).toBe('done');
  });
  it('a change whose working copy is gone is given back with a word, instead of standing still', async () => {
    const w = await world();
    const service = createChanges(w.deps);
    await service.wish('show how long each task takes');
    for (let i = 0; i < 3; i += 1) { for (const t of await service.tick()) await w.add(t); await w.settleDown(); await service.idle(); }
    const holder = w.state.tasks().find((t) => t.brief.by_code)!;
    await w.state.saveTask({ ...holder, status: 'cancelled' });
    await service.tick();
    expect(only(w)).toMatchObject({ status: 'held' });
    expect(only(w).say).toContain('Say it once more.');
  });
  it('a screen that was never built is left as it is and named; a wish about it does build it', async () => {
    const run = async (wish: string) => {
      const w = await world({ impact: { screens: ['SCR-001', 'SCR-004'].map((id) => ({ id, why: ['the text x'] })) } });
      await w.add({ id: 'tsk_old', kind: 'screen', screen: 'SCR-004', status: 'placeholder', change: null, files: [], brief: {} } as never);
      const service = createChanges(w.deps);
      await service.wish(wish);
      const screens = (await drive(w, service)).filter((t) => t.brief!.stage !== 'shape').flatMap((t) => t.screen ?? t.screens!);
      return [screens, only(w).say] as const;
    };
    const [other, say] = await run('show how long each task takes');
    expect(other).not.toContain('SCR-004');
    expect(say).toContain('Four page is not built yet, so this change does not show there.');
    const [own, done] = await run('show on the Four page how long each task takes');
    expect(own).toContain('SCR-004');
    expect(done).not.toContain('not built yet');
    const [, look] = await run('Use a side menu'); // a stand-in shows the look and the menu like every page
    expect(look).toContain('is ready');
    expect(look).not.toContain('not built yet');
  });
  it('more screens than the editor takes go to screen workers, one of a group at a time', async () => {
    const w = await world({ impact: { screens: ['SCR-001', 'SCR-002', 'SCR-004'].map((id) => ({ id, why: ['x'] })) } });
    const service = createChanges(w.deps);
    await service.wish('show how long each task takes');
    const screens = (await drive(w, service)).filter((t) => t.role === 'screen');
    expect(screens.map((t) => t.depends_on!.length)).toEqual([0, 1, 0]);
    expect(screens[1]!.depends_on).toEqual([screens[0]!.id]);
  });
  it.each([
    ['real login please', 'cancelled', 'I cannot add this now'],
    ['why is this empty?', 'done', 'A demo app'],
  ])('answers "%s" honestly and builds nothing', async (wish, status, say) => {
    const w = await world();
    const service = createChanges(w.deps);
    await service.wish(wish);
    expect(await drive(w, service)).toEqual([]);
    expect(only(w)).toMatchObject({ status, say: expect.stringContaining(say) });
    expect(w.copies).toEqual([]);
  });
  it('a big new feature is kept for later, not built shallow', async () => {
    const w = await world({ impact: { big: true } });
    const service = createChanges(w.deps);
    await service.wish('add a new page to chat');
    await drive(w, service);
    expect(only(w)).toMatchObject({ status: 'held', say: expect.stringContaining('planning step') });
    expect(w.submitted).toEqual([]);
  });
  const SPEC = { understanding: 'A chat between members.', operations: [{ op: 'thing.add', thing: { name: 'Note' }, why: 'w' }, { op: 'screen.add', screen: { id: 'SCR-H01' }, why: 'w' }] };
  /** a model that calls the wish big, then writes `plans` one by one */
  async function bigWish(plans: string[]) {
    const w = await world({ live: true });
    const asked: string[] = [];
    (w.deps as { modelPort: unknown }).modelPort = { ask: async (_job: string, _who: unknown, prompt: { system: string; user: string }) => {
      asked.push(prompt.user);
      return { text: prompt.system.startsWith('You plan') ? plans.shift() ?? '' : JSON.stringify({ kind: 'big', understanding: 'A chat between members' }), cost_micro_usd: 1 };
    } };
    const service = createChanges(w.deps);
    await service.wish('let members chat with each other');
    await drive(w, service);
    return { w, service, asked };
  }

  it('with a model a big new piece gets a short plan, shown before anything is built, and is built after a yes (M6)', async () => {
    const { w, service, asked } = await bigWish(['not json', JSON.stringify(SPEC)]);
    expect(only(w)).toMatchObject({ status: 'asking', say: expect.stringContaining('A chat between members. This is more than a small change, so here is the plan first:') });
    expect(w.state.questions().at(-1)).toMatchObject({ options: ['Yes, build it', 'Keep it for later'] });
    expect(w.copies).toEqual([]);
    // the second plan was told why the first was refused
    expect(asked.at(-1)).toContain('Your last plan was refused');
    const paid = asked.length;
    await answer(w, 'Yes, build it');
    const seen = await drive(w, service);
    expect(asked).toHaveLength(paid); // what was shown is what is built: nobody is asked again
    expect(seen.map((t) => t.brief!.stage)).toContain('shape');
    expect(only(w)).toMatchObject({ status: 'done', after_version: 'v2' });
    expect(w.state.task(w.submitted[0]!)).toMatchObject({ role: 'reviewer', model_ops: expect.arrayContaining([expect.objectContaining({ op: 'thing.add' })]) });
  });

  it('a big new piece nobody can plan, or nobody wants now, stays held and nothing is built', async () => {
    const none = await bigWish(['', '{"operations": []}']);
    expect(only(none.w)).toMatchObject({ status: 'held', say: expect.stringContaining('I could not write a plan') });
    const later = await bigWish([JSON.stringify(SPEC)]);
    await answer(later.w, 'Keep it for later');
    await drive(later.w, later.service);
    expect(only(later.w)).toMatchObject({ status: 'held', say: expect.stringContaining('I kept it for later.') });
    expect([...none.w.submitted, ...later.w.submitted]).toEqual([]);
  });

  it.each([false, true])('a vague wish gets one short question before anything is built (live: %s)', async (live) => {
    const w = await world({ live });
    if (live) (w.deps as { modelPort: unknown }).modelPort = { ask: async () => ({ text: JSON.stringify({ kind: 'look', understanding: 'A nicer app' }), cost_micro_usd: 1 }) };
    const service = createChanges(w.deps);
    await service.wish('make it nicer');
    await drive(w, service);
    expect(only(w).status).toBe('asking');
    expect(w.state.questions().at(-1)).toMatchObject({ text: 'What should be different?', options: ['How it looks', 'What it says', 'How it works', 'Leave it as it is'] });
    expect(w.copies).toEqual([]);
    await answer(w, 'How it looks');
    await drive(w, service);
    expect(w.state.questions()).toHaveLength(1);
    expect(only(w).status).not.toBe('asking');
  });

  it('knows what the look alone can answer, and says a wish from before the preview waits', async () => {
    expect(['Warmer colours and rounder corners', 'make it feel like a sports magazine', 'add a search to the list', 'remind me the day before'].map(aboutLook)).toEqual([true, true, false, false]);
    const w = await world();
    const change = await createChanges(w.deps).wish('add a search to the list', { later: true });
    expect(change).toMatchObject({ status: 'queued', say: 'Noted. I will make this change as soon as your app is ready to try.' });
  });

  it('example entries a model wrote need no worker and no test writer', async () => {
    const w = await world({ live: true, impact: { screens: [{ id: 'SCR-001', why: ['its example entries changed'] }] } });
    (w.deps as { modelPort: unknown }).modelPort = { ask: async () => ({ text: JSON.stringify({ kind: 'data', understanding: 'Two more tasks', operations: [{ op: 'demo.set_row', thing: 'Task', set: 'typical', values: { id: 'demo_9', title: 'Wrap the lamp' }, why: 'asked' }] }), cost_micro_usd: 1 }) };
    const service = createChanges(w.deps);
    await service.wish('show two more example tasks');
    expect(await drive(w, service)).toEqual([]);
    expect(only(w)).toMatchObject({ status: 'done', after_version: 'v2', proven: 'not proven' });
  });

  it('a wish that names what to change is not vague', () => {
    expect(['make it nicer', 'improve the home screen', 'make the corners rounder', 'rename "Save" to "Keep"', 'show how long each task takes', 'it looks boring'].map(vague))
      .toEqual([true, true, false, false, false, true]);
  });

  it('taking a screen out always asks first; "leave it" changes nothing', async () => {
    const w = await world({ impact: { removed: ['SCR-003'] } });
    const service = createChanges(w.deps);
    await service.wish('remove the Three page');
    await drive(w, service);
    expect(only(w)).toMatchObject({ status: 'asking', say: expect.stringContaining('Three page') });
    await answer(w, 'Leave it as it is');
    await drive(w, service);
    expect(only(w).status).toBe('cancelled');
    expect(w.copies).toEqual([]);
  });
  it('a failed gate holds the whole change and leaves the version; undo goes through the gate', async () => {
    let ok = false;
    const w = await world({ gate: () => ({ verdict: ok ? 'pass' : 'fail' }) });
    const service = createChanges(w.deps);
    await service.wish('show how long each task takes');
    await drive(w, service);
    expect(only(w)).toMatchObject({ status: 'held', after_version: null });
    ok = true;
    await service.wish('show how long each task takes');
    await drive(w, service);
    await service.wish('undo');
    await drive(w, service);
    await answer(w, 'Keep what I added');
    await drive(w, service);
    expect(only(w, 2)).toMatchObject({ status: 'done', after_version: 'v3', say: expect.stringContaining('as it was in v1') });
  });
  it('a look the editor set as a theme needs no screen worker', async () => {
    const w = await world({ impact: { screens: ['SCR-001', 'SCR-002', 'SCR-004'].map((id) => ({ id, why: ['the look changed'] })) } });
    const service = createChanges(w.deps);
    await service.wish('use a warmer colour');
    const roles: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      for (const t of await service.tick()) {
        roles.push(`${t.role}:${String(t.brief!.stage)}`);
        await w.add({ ...t, status: 'done', ...(t.role === 'editor' ? { model_ops: [{ op: 'look.set', corner: 16, why: 'warmer' }] } : {}) });
      }
      await w.settleDown();
      await service.idle();
    }
    expect(roles).toEqual(['editor:shape']);
  });
  it.each([['only wrote the menu again', 'bottom-bar', false], ['changed the menu', 'hub', true]])('an earlier look that %s', async (_what, menuBefore, says) => {
    const w = await world();
    const model = await w.deps.models.load(w.paths.live);
    const look = { corner: 16, navigation: { kind: 'bottom-bar', places: {}, bar_on: [] } } as unknown as typeof model.look;
    w.setModel({ ...model, look });
    w.history['c0:shared/model/app.json'] = JSON.stringify({ ...model, look: { ...look, corner: 2, navigation: { ...look.navigation, kind: menuBefore } } });
    const service = createChanges(w.deps);
    const { id } = await service.wish('undo');
    await drive(w, service);
    await w.state.saveChange({ ...only(w), id, wish: 'Make it nicer', status: 'done', after_version: 'v8' } as never);
    const operations = [{ op: 'look.set', corner: 16, navigation: { kind: 'bottom-bar' }, why: 'nicer' }];
    await w.put(w.paths.state, `change-plans/${id}.json`, JSON.stringify({ ...await loadPlan(w.deps, id), live_commit: 'c0', reading: { kind: 'look', operations } }));
    await service.wish('Use a side menu');
    await drive(w, service);
    expect(w.says.some((m) => m.text.includes('reverses your change in v8'))).toBe(says);
    expect(w.says.some((m) => m.text.includes('menu that comes in from the side'))).toBe(true);
  });
  it('tests only for the screens that show something new', async () => {
    const w = await world({ impact: { screens: [{ id: 'SCR-001', why: ['its parts changed: SCR-001.note'] }, { id: 'SCR-002', why: ['the call addTask carries changed data'] }] } });
    const service = createChanges(w.deps);
    await service.wish('show how long each task takes');
    expect((await drive(w, service)).filter((t) => t.role === 'test-writer').map((t) => t.screen)).toEqual(['SCR-001']);
  });
  it('a held change can be tried again: the tasks of the first try are kept as its own, and do not count', async () => {
    let ok = false;
    const w = await world({ gate: () => ({ verdict: ok ? 'pass' : 'fail' }) });
    const service = createChanges(w.deps);
    const { id } = await service.wish('show how long each task takes');
    await drive(w, service);
    expect(only(w).status).toBe('held');
    const first = w.state.tasks().filter((t) => !t.brief['by_code']).map((t) => t.id);
    ok = true;
    await service.retry(id);
    const again = await drive(w, service);
    expect(again.map((t) => t.role)).toEqual(['editor', 'test-writer', 'editor']);
    expect(only(w)).toMatchObject({ status: 'done', after_version: 'v2' });
    // a task without a change that is failed or cancelled would be asked about as a stuck task of the build
    expect(first.map((t) => w.state.task(t).change)).toEqual(first.map(() => id));
  });
  it('a second wish waits; cancelling the first in the middle throws its copy away and frees the second', async () => {
    const w = await world();
    const service = createChanges(w.deps);
    const first = await service.wish('show how long each task takes');
    await service.wish('show a note on each task');
    const [task] = await service.tick();
    await w.add({ ...task, holds_lease: true });
    expect(await service.tick()).toEqual([]);
    expect(only(w, 1).status).toBe('queued');
    await service.cancel(first.id);
    expect(w.removed).toEqual([first.id]);
    expect(w.state.tasks().map((t) => t.status)).toEqual(['cancelled', 'cancelled']);
    await drive(w, service);
    expect(only(w, 0).status).toBe('cancelled');
    expect(only(w, 1).status).toBe('done');
  });
  it('a new process goes on from the records at every status', async () => {
    const w = await world();
    await createChanges(w.deps).wish('call the button "Keep it"', { screen: 'SCR-001', element: 'SCR-001.save' });
    const statuses = new Set<string>();
    for (let i = 0; i < 12; i += 1) {
      statuses.add(only(w).status);
      if (only(w).status === 'asking') await answer(w, 'Only here');
      const service = createChanges(w.deps); // a fresh service each time: a crash
      for (const t of await service.tick()) await w.add({ ...t, status: 'done' });
      await w.settleDown();
      await service.idle();
    }
    expect([...statuses]).toEqual(expect.arrayContaining(['queued', 'asking', 'building', 'done']));
    expect(w.submitted).toHaveLength(1);
    const c = w.state.changes()[0]!;
    await w.state.saveChange({ ...(c as object), status: 'planning' } as never); // died while planning
    await createChanges(w.deps).tick();
    expect(only(w).status).not.toBe('planning');
  });
  describe('what the user entered', () => {
    const run = async (say: string, migrate = async (_m: unknown, _d: string, x: { drops: string[]; yes: string[] }) => { asked.push(x); return { status: 'written' as const, asks: [], refused: [] }; }) => {
      const w = await world({ after: (m) => { delete m.things.Task!.fields.title; }, impact: { shape_changed: true }, store: 'pg', migrate });
      const service = createChanges(w.deps);
      await service.wish('tasks need no name any more');
      await drive(w, service);
      const q = only(w);
      expect(q).toMatchObject({ status: 'asking', say: expect.stringContaining('deleting cannot be undone') });
      await answer(w, say);
      await drive(w, service);
      return w;
    };
    let asked: { drops: string[]; yes: string[] }[] = [];
    it('is deleted only after the words "delete … for good"', async () => {
      asked = [];
      const w = await run('Do it, and delete what I entered for good');
      expect(only(w).status).toBe('done');
      expect(asked).toEqual([expect.objectContaining({ drops: ['Task.title'], yes: ['Task.title'] })]);
    });
    it('is kept otherwise, and the change goes on where it was', async () => {
      asked = [];
      const w = await run('Do it, and keep what I entered');
      expect(only(w).status).toBe('done');
      expect(asked).toEqual([expect.objectContaining({ drops: [], yes: [] })]);
      expect(w.state.tasks().filter((t) => t.brief.stage === 'shape')).toHaveLength(1);
    });
    it('leaves the app alone when the user says so, and holds when the database refuses', async () => {
      expect(only(await run('Leave it as it is')).status).toBe('cancelled');
      const w = await run('Do it, and keep what I entered', async () => ({ status: 'needs-yes' as const, asks: ['Delete it?'], refused: [] }) as never);
      expect(only(w).status).toBe('held');
      expect(w.submitted).toEqual([]);
    });
  });
  it('a written rule the editor changed on its own is asked about, or the change is held when the one question is used', async () => {
    const w = await world({ after: (m) => { m.rules['RUL-001']!.text = 'A task needs no name.'; } });
    const service = createChanges(w.deps);
    await service.wish('let me save tasks faster');
    await drive(w, service);
    expect(only(w)).toMatchObject({ status: 'asking', say: expect.stringContaining('A task has a name.') });
    await service.cancel(only(w).id);
    await service.wish('bigger', { screen: 'SCR-001', element: 'SCR-001.save' });
    await drive(w, service);
    await answer(w, 'Only here');
    await drive(w, service);
    expect(only(w, 1)).toMatchObject({ status: 'held', say: expect.stringContaining('A task has a name.') });
    expect(w.submitted).toEqual([]);
  });
  it('a look that changed nothing is not reported as done', async () => {
    const w = await world();
    w.deps.trials.look = async () => ({ ok: true, picture: { mime: 'image/png', base64: 'same' }, text: '', shot: null, problems: [] });
    const service = createChanges(w.deps);
    await service.wish('rounder corners', { screen: 'SCR-001' });
    await drive(w, service);
    expect(only(w)).toMatchObject({ status: 'held', say: expect.stringContaining('Nothing looks different') });
  });
  it('reads the model answer only when it has the right shape', () => {
    const model = smallModel();
    expect(parse('sorry', model)).toBeNull();
    expect(parse('{"kind":"hack","understanding":"x"}', model)).toBeNull();
    expect(parse('ok {"kind":"data","understanding":"x","screens":["SCR-001","SCR-999"],"overrides":["RUL-9"]}', model)).toMatchObject({ screens: ['SCR-001'], overrides: [], operations: [] });
  });
});
