/** One wish at a time, from the sentence to a new version, or held with the old one untouched (design 8.5). */
import type { AppModel, ChangeRecord, ChangeService, GateVerdict, ModelOp, RecordedFile, TaskRecord } from '../../contracts/index.ts';
import { join as pathOf } from 'node:path';
import { canonicalJson, exists, HarnessError, messageOf, newId, placeholderScreens, sha256File, writeAtomic } from '../../core/index.ts';
import type { Additions } from '../addition/index.ts';
import type { ChangesDeps } from '../deps.ts';
import { fullTask } from '../deps.ts';
import { judgeInChange } from './judge.ts';
import { proveLook } from './look-proof.ts';
import type { Plan } from './plan-file.ts';
import { targetsOf } from './targets.ts';
import { loadPlan, savePlan } from './plan-file.ts';
import { aboutLook, readWish } from './read-wish.ts';
import { join, NOTHING, questionFor, seriousIn, without } from './must-ask.ts';
import { BUILD_IT, DELETE_IT, doneText, heldText, keptForLater, LEAVE_IT, noPlan, NOT_NOW, notPossible, specText, stillEmpty, tooBig, touches } from './say.ts';
import { writeSpec } from './big-spec.ts';

export interface ChangeServiceMore extends ChangeService {
  /** `done` of a task inside a change (instead of gate.submit) */
  judge(task: string): Promise<GateVerdict>;
  /** resolves when nothing runs in the background */
  idle(): Promise<void>;
}
const RUNNING = ['planning', 'asking', 'building', 'publishing'];
/** the two ways out of a change on hold, as its question offers them */
const HELD = ['Try again', 'Drop it'];
const SAYS_YES = /^(yes|ok|okay|sure|build it|go ahead)\b/i;
const DEMO_ONLY = new Set(['demo.set_row', 'demo.set_recipe']);
const VALUES_ONLY = new Set(['word.set_text', 'word.add', 'look.set', 'app.set', ...DEMO_ONLY]);
/** the reasons of an impact report that show on the screen itself; the others say that something it uses changed */
const SHOWS = /^(its |the screen is new|the text |the rule |it opened )/;

export function createChanges(deps: ChangesDeps & { additions?: Additions }): ChangeServiceMore {
  const { state, paths, workspace, models } = deps;
  const issued = new Set<string>();
  const background = new Map<string, Promise<void>>();
  const stops = new Map<string, AbortController>();
  let busy = false;
  const get = (id: string): ChangeRecord => {
    const c = state.changes().find((x) => x.id === id);
    if (!c) throw new HarnessError('not_found', `There is no change ${id}.`);
    return c;
  };
  const update = async (id: string, part: Partial<ChangeRecord>): Promise<ChangeRecord> => {
    const next = { ...get(id), ...part, updated: deps.clock.now().toISOString() };
    await state.saveChange(next);
    return next;
  };
  const tell = (id: string, say: string, more: { question?: string; options?: string[] } = {}) => state.say({ from: 'harness', text: say, change: id, ...more });
  // `past`: of a try before "try again"; it keeps its change, so that nobody takes it for a stuck task of the build
  const tasksOf = (id: string) => state.tasks().filter((t) => t.change === id && !t.brief.by_code && !t.brief.past);

  async function wish(words: string, at: { screen?: string; element?: string; later?: boolean } = {}): Promise<ChangeRecord> {
    const clean = words.trim();
    if (!clean) throw new HarnessError('bad_args', 'Write what you would like to change.');
    const now = deps.clock.now().toISOString();
    const waiting = state.changes().some((c) => c.status === 'queued' || RUNNING.includes(c.status));
    const say = at.later ? 'Noted. I will make this change as soon as your app is ready to try.' : waiting ? 'Noted. I will do this after the change before it.' : 'Noted. I am reading it now.';
    const c: ChangeRecord = { id: newId('chg'), wish: clean, at_screen: at.screen ?? at.element?.split('.')[0] ?? null, at_element: at.element ?? null, status: 'queued', say, task: null, screens: [], before_version: state.build().app_version, after_version: null, proven: 'not proven', created: now, updated: now };
    await deps.additions?.claim(c); // before it is saved, so that no tick reads it as a plain wish
    await state.saveChange(c);
    await state.say({ from: 'user', text: clean, change: c.id });
    await tell(c.id, say);
    return c;
  }

  /** What was found wrong in the copy of a change that is given up is not wrong in the app: no repair may start for it. */
  async function forgetFaults(id: string, more: TaskRecord['tries'] = {}): Promise<void> {
    const found = new Set([...Object.keys(more), ...tasksOf(id).flatMap((t) => Object.keys(t.tries))]);
    for (const f of state.faults()) if (f.status === 'open' && found.has(f.id) && f.first_seen >= get(id).created) await state.saveFault({ ...f, status: 'dropped' });
  }

  async function end(id: string, status: 'done' | 'held' | 'cancelled', say: string, more: Partial<ChangeRecord> = {}): Promise<void> {
    if (status !== 'done') for (const t of tasksOf(id)) {
      if (['done', 'cancelled', 'failed', 'placeholder'].includes(t.status)) continue;
      await state.saveTask({ ...t, status: 'cancelled', holds_lease: false, outcome: { kind: 'cancelled', say, notes: null, commit: null } });
      await state.leases.release(t.id);
    }
    const plan = await loadPlan(deps, id);
    const holder = state.tasks().find((t) => t.id === plan.publish_task);
    if (status !== 'done' && holder && holder.status !== 'done') {
      await state.saveTask({ ...holder, status: 'cancelled', holds_lease: false, outcome: { kind: 'cancelled', say, notes: null, commit: null } });
      await state.leases.release(holder.id);
    }
    if (status !== 'done') await forgetFaults(id, holder?.tries);
    if (plan.copy) await workspace.removeCopy(copyTask(id, plan.copy));
    await update(id, { status, say, ...more });
    // a change on hold asks: the pages and the command line draw a question, and the conductor acts on its answer
    const asked = status === 'held' ? await askAboutHeld(id, say) : null;
    if (status !== 'held') await closeHeld(id, HELD[1]!);
    await tell(id, say, asked ? { question: asked, options: HELD } : {});
    for (const key of issued) if (key.startsWith(`${id}:`)) issued.delete(key);
  }
  const hold = (id: string, why: string) => end(id, 'held', heldText(why));
  const heldQuestions = (id: string) => state.questions().filter((q) => q.id.startsWith(`held:${id}:`));
  async function askAboutHeld(id: string, text: string): Promise<string> {
    const q = { id: `held:${id}:${heldQuestions(id).length + 1}`, task: null, text, options: [...HELD], answer: null, asked: deps.clock.now().toISOString(), answered: null };
    await state.saveQuestion(q);
    return q.id;
  }
  async function closeHeld(id: string, answer: string): Promise<void> {
    for (const q of heldQuestions(id)) if (q.answer === null) await state.saveQuestion({ ...q, answer, answered: deps.clock.now().toISOString() });
  }
  const copyTask = (id: string, copy: string | null = null) => fullTask(deps, { id, role: 'editor', kind: 'change', change: id, copy });

  async function ask(id: string, plan: Plan, question: string, options: string[]): Promise<void> {
    const q = { id: `q_${id}`, task: null, text: question, options: options.slice(0, 4), answer: null, asked: deps.clock.now().toISOString(), answered: null };
    await savePlan(deps, { ...plan, question: q.id });
    await state.saveQuestion(q);
    await update(id, { status: 'asking', say: question });
    await tell(id, question, { question: q.id, options: q.options });
  }

  async function plan(change: ChangeRecord): Promise<void> {
    const stop = new AbortController();
    stops.set(change.id, stop);
    try {
      const old = await loadPlan(deps, change.id);
      const model = await models.load(paths.live);
      const added = await deps.additions?.read(change.id, model, old.answer); // design 2.13: a new piece of the book, not a wish
      if (added && 'hold' in added) return await hold(change.id, added.hold);
      const planned = old.planned ? old.reading : null; // its plan was shown, and this is the answer to it
      if (planned && !SAYS_YES.test(old.answer ?? '')) return await end(change.id, 'held', heldText(keptForLater));
      const reading = added ? added.reading : planned ?? await readWish(deps, change, model, old.answer, stop.signal);
      if (get(change.id).status === 'cancelled') return;
      const p: Plan = { ...old, reading };
      // the operations of an addition and of a written plan are applied by code, which may give IDs
      const byCode = Boolean(added || planned);
      /** what is too big for one change gets a short plan, and is built once the user has read it and says yes; without a model it waits */
      const tooMuch = async (): Promise<void> => {
        if (!deps.config.live) return end(change.id, 'held', tooBig);
        const spec = await writeSpec(deps, change, model, reading.understanding, stop.signal);
        if (get(change.id).status === 'cancelled') return;
        if (!spec) return hold(change.id, noPlan);
        return ask(change.id, { ...p, reading: spec.reading, planned: true }, specText(model, spec.model, spec.reading.understanding), [BUILD_IT, NOT_NOW]);
      };
      if (old.answer === LEAVE_IT) return await end(change.id, 'cancelled', 'I left it as it is.');
      if (reading.kind === 'question') return await end(change.id, 'done', reading.answer || 'I looked, and found nothing in the app that answers this.');
      if (reading.kind === 'not_possible') return await end(change.id, 'cancelled', notPossible(reading.answer));
      if (reading.kind === 'big') return await tooMuch();
      if (reading.kind === 'restore') return await restore(change, p);

      const applied = models.apply(model, reading.operations, { actor: byCode ? 'code' : 'editor', by: change.id, add_only: false, user_change: true });
      const ops = applied.ok ? reading.operations : []; // a refused operation goes to the editor, who sees the wish as typed
      const impact = applied.ok && ops.length ? models.impact(model, applied.model) : null; // no operations yet: known after the shared parts
      if (!byCode && impact && isBig(model, impact, applied.ok ? applied.model : model)) return await tooMuch();
      const serious = join(applied.ok ? seriousIn(model, applied.model) : NOTHING, {
        rules: reading.overrides.filter((r) => model.rules[r]?.by === 'book'), screens: reading.kind === 'remove_screen' ? reading.screens : [],
      });
      const rules = serious.rules;
      const question = added && reading.question ? reading.question : questionFor(model, serious, reading.question);
      if (!old.question && question) return await ask(change.id, { ...p, covered: serious }, question.text, question.options);
      const open = without(serious, old.covered);
      if (open.rules.length || open.screens.length) return await hold(change.id, `${questionFor(model, open, null)!.text.replace(' Shall I do it?', '')} I had asked you something else, so I did not do this on my own.`);
      const supersedes = await reversed(change.id, ops, model);
      const live = await workspace.head(paths.live);
      const copy = await workspace.makeCopy(copyTask(change.id));
      if (ops.length && applied.ok) {
        await models.save(copy, applied.model);
        await deps.generators.generate(applied.model, copy);
        await deps.generators.seed(applied.model, copy);
      }
      const start = await workspace.head(copy);
      if (ops.length) await workspace.commitAll(copy, change.wish, { Change: change.id });
      const screens = [...new Set([...(impact?.screens.map((s) => s.id) ?? []), ...reading.screens])].filter((s) => !impact?.removed.includes(s) && !(reading.kind === 'remove_screen' && reading.screens.includes(s)));
      // One task holds the change copy from here to the gate. It waits on itself, so no worker is ever started for it.
      // the gate applies an editor's operations as an editor, who may not give the book's IDs; a role it does not know applies them as code
      const holder = fullTask(deps, { kind: 'change', role: byCode ? 'reviewer' : 'editor', change: change.id, status: 'waiting', step: 'building', title: change.wish, copy, base_commit: live, brief: { by_code: true, publish: true, alone: true, change_copy: copy } });
      await state.saveTask({ ...holder, depends_on: [holder.id] });
      await savePlan(deps, { ...p, reading: { ...reading, operations: ops, overrides: rules }, copy, live_commit: live, copy_commit: start, impact, screens, supersedes, publish_task: holder.id });
      const say = `${impact ? touches(model, reading.understanding, impact) : reading.understanding}${supersedes.length ? ` This reverses your change in ${supersedes.join(', ')}.` : ''}`;
      await update(change.id, { status: 'building', task: holder.id, screens, say });
      await tell(change.id, say);
    } catch (error) {
      if (stop.signal.aborted) return;
      state.log({ kind: 'error', result: 'fail', what: 'change', change: change.id, message: messageOf(error) });
      await hold(change.id, 'I could not work out how to do this.');
    } finally {
      stops.delete(change.id);
    }
  }

  const isBig = (before: AppModel, impact: NonNullable<Plan['impact']>, after: AppModel) => impact.big || impact.added.filter((id) => after.screens[id]).length > 1 || Object.keys(after.roles).length > Object.keys(before.roles).length;
  /** Versions of earlier changes that set what this one sets to something else. What a restore undid already is not reversed again. */
  async function reversed(id: string, ops: ModelOp[], now: AppModel): Promise<string[]> {
    const mine = new Set(ops.flatMap((o) => targetsOf(o, now.look)));
    const out: string[] = [];
    for (const c of state.changes()) {
      if (c.id === id || c.status !== 'done' || !c.after_version) continue;
      const plan = await loadPlan(deps, c.id);
      if (plan.undone_by || !plan.reading) continue;
      const kept = plan.live_commit ? await workspace.showFile(paths.live, plan.live_commit, 'shared/model/app.json') : null;
      const before = kept ? (JSON.parse(kept) as AppModel).look : undefined;
      if (plan.reading.operations.some((o) => targetsOf(o, before).some((t) => mine.has(t)))) out.push(c.after_version);
    }
    return out;
  }

  async function restore(change: ChangeRecord, p: Plan): Promise<void> {
    const last = state.changes().filter((c) => c.status === 'done' && c.after_version).at(-1);
    const version = p.reading?.version ?? last?.before_version ?? null;
    if (!version || !state.publications().some((x) => x.app_version === version)) return end(change.id, 'cancelled', version ? `There is no version ${version} to go back to.` : 'There is no earlier version to go back to.');
    if (!p.answer && p.reading?.question) return ask(change.id, p, `I can go back to ${version}. ${p.reading.question.text}`, p.reading.question.options);
    const next: Plan = { ...p, restore: { version, data: /that day/i.test(p.answer ?? '') ? 'that-day' : 'keep', from: state.build().app_version } };
    await savePlan(deps, next);
    await update(change.id, { status: 'publishing', say: `Going back to ${version}.` });
  }

  const brief = (change: ChangeRecord, p: Plan, stage: string) => ({
    stage, change_copy: p.copy, wish: change.wish, understanding: p.reading?.understanding ?? change.wish, answer: p.answer, element: change.at_element,
    before_commit: p.live_commit, overrides: p.reading?.overrides ?? [], impact: p.impact, operations: p.reading?.operations ?? [],
  });

  /** Screens this change would touch that were never built, and that the wish is not about: a change does not build them on the side. */
  const notBuilt = (change: ChangeRecord, p: Plan, model: AppModel): string[] => {
    const empty = placeholderScreens(state.tasks(), state.changes());
    const meant = (s: string) => change.at_screen === s || (p.reading!.screens.length === 1 && p.reading!.screens[0] === s) || change.wish.toLowerCase().includes((model.screens[s]?.title ?? s).toLowerCase());
    return p.screens.filter((s) => empty.has(s) && !meant(s));
  };

  /** The tasks of the next stage, or null when the stage has nothing to do. */
  function stageTasks(stage: 'shape' | 'tests' | 'screens', change: ChangeRecord, p: Plan, after: AppModel): Partial<TaskRecord>[] {
    const kind = p.reading!.kind;
    // a look or words the editor itself set in the model show by themselves: no screen worker either (design 8.5)
    const editors = tasksOf(change.id).flatMap((t) => (t.status === 'done' ? t.model_ops : []));
    const ops = p.reading!.operations;
    const byEditor = ops.length === 0 && editors.length > 0 && editors.every((o) => (kind === 'look' && o.op === 'look.set') || (kind === 'words' && o.op === 'word.set_text'));
    // "bigger, warmer buttons on Home": the look is set for the whole app, and what else was asked of Home is its worker's job
    const unbuilt = notBuilt(change, p, after);
    const touched = p.screens.filter((s) => !unbuilt.includes(s));
    const named = byEditor && kind === 'look' ? touched.filter((s) => p.reading!.screens.includes(s)) : [];
    const codeDidIt = (ops.length > 0 && ops.every((o) => VALUES_ONLY.has(o.op))) || (byEditor && !named.length);
    const worked = named.length ? named : touched;
    // another layout changes nothing shared: only its screens are written again, each by a screen worker with its sheet
    const layoutOnly = ops.length > 0 && ops.every((o) => o.op === 'layout.set' && !o.set);
    const base = { change: change.id, priority: 0 } as const;
    const title = (s: string) => after.screens[s]?.title ?? s;
    if (stage === 'shape') {
      if (codeDidIt || layoutOnly) return [];
      return [{ ...base, kind: 'change', role: 'editor', title: `Shared parts for: ${change.wish}`, screens: p.screens, lease: ['shared/calls/', 'shared/rules/', 'shared/demo/', 'shared/upgrades/', 'frontend/kit/', 'frontend/theme/'], brief: { ...brief(change, p, stage), goal: 'Change the app model with model_op and the shared parts. Leave the screens and the tests alone.' } }];
    }
    if (stage === 'tests') {
      // demo rows change no behaviour: the gate's own tests run on them, and a test that wants one certain row proves nothing more
      if (kind === 'look' || (ops.length > 0 && ops.every((o) => DEMO_ONLY.has(o.op)))) return [];
      // a screen that shows nothing new gets no test writer: its test could never fail on the version before
      const shows = new Set([...p.reading!.screens, ...(p.impact?.screens.filter((x) => x.why.some((why) => SHOWS.test(why))).map((x) => x.id) ?? [])]);
      const own = touched.filter((s) => shows.has(s));
      return (own.length ? own : touched).map((s) => ({ ...base, kind: 'tests', role: 'test-writer', screen: s, group: after.screens[s]?.group ?? null, lease: [`tests/${s}/`], title: `Tests for ${title(s)}`, brief: { ...brief(change, p, stage), must_fail_on: ['placeholder', 'shell', 'version before'] } }));
    }
    if (codeDidIt || !worked.length) return [];
    if (!layoutOnly && worked.length <= deps.config.settings.change.editor_screens) {
      return [{ ...base, kind: 'change', role: 'editor', title: change.wish, screens: worked, lease: ['frontend/kit/', ...worked.map((s) => `frontend/screens/${s}/`)], brief: { ...brief(change, p, stage), goal: 'Change these screens. The new tests are in place; never edit them.' } }];
    }
    const lastOf = new Map<string, string>(); // one screen of a group at a time
    return worked.map((s) => {
      const id = newId('tsk');
      const group = after.screens[s]?.group ?? s;
      const before = lastOf.get(group);
      lastOf.set(group, id);
      return { ...base, id, kind: 'screen', role: 'screen', screen: s, group, depends_on: before ? [before] : [], lease: [`frontend/screens/${s}/`], title: title(s), brief: { ...brief(change, p, stage), why: p.impact?.screens.find((x) => x.id === s)?.why ?? [] } };
    });
  }

  async function advance(change: ChangeRecord): Promise<Partial<TaskRecord>[]> {
    let p = await loadPlan(deps, change.id);
    const holder = state.tasks().find((t) => t.id === p.publish_task);
    if (holder?.status === 'pending') await state.saveTask({ ...holder, status: 'waiting' }); // a restart put it back
    if (holder?.status === 'cancelled') { // its working copy went with it: nobody can go on, and the build would stand still without a word
      await hold(change.id, 'Its working copy is gone. Say it once more.');
      return [];
    }
    const mine = tasksOf(change.id);
    const bad = mine.find((t) => ['failed', 'blocked', 'cancelled', 'placeholder'].includes(t.status) && !mine.some((n) => n.retry_of === t.id));
    if (bad && !Array.isArray(bad.brief.requests)) {
      await hold(change.id, `One part could not be made to work: ${bad.title}.`);
      return [];
    }
    for (const stage of ['shape', 'tests', 'screens'] as const) {
      const there = mine.filter((t) => t.brief.stage === stage);
      if (there.length) {
        if (there.some((t) => t.status !== 'done')) return [];
        if (stage === 'shape' && !p.shape_checked) { // always, whatever was known before: the editor may have done more
          const [before, after] = [await models.load(paths.live), await models.load(p.copy!)];
          const impact = models.impact(before, after);
          if (!p.planned && isBig(before, impact, after) && !(await deps.additions?.has(change.id))) {
            await end(change.id, 'held', tooBig);
            return [];
          }
          const screens = [...new Set([...impact.screens.map((s) => s.id), ...impact.added.filter((s) => after.screens[s]), ...p.screens])].filter((s) => after.screens[s]);
          p = { ...p, impact, screens, shape_checked: true };
          await savePlan(deps, p);
          const say = touches(before, p.reading!.understanding, impact);
          await update(change.id, { screens, say });
          await tell(change.id, say);
          const open = without(seriousIn(before, after), p.covered);
          const question = questionFor(before, open, null);
          if (question && !p.question) {
            await ask(change.id, { ...p, covered: join(p.covered, open) }, question.text, question.options);
            return [];
          }
          if (open.rules.length || open.screens.length) {
            await hold(change.id, `${question!.text.replace(' Shall I do it?', '')} I had asked you something else, so I did not do this on my own.`);
            return [];
          }
        }
        continue;
      }
      const key = `${change.id}:${stage}`;
      if (issued.has(key)) return []; // handed out, not saved yet
      const tasks = stageTasks(stage, change, p, await models.load(p.copy!));
      if (!tasks.length) continue;
      issued.add(key);
      return tasks;
    }
    if (mine.some((t) => !['done', 'failed', 'cancelled', 'blocked'].includes(t.status))) return [];
    await publish(change, p);
    return [];
  }

  async function publish(change: ChangeRecord, p: Plan): Promise<void> {
    const isLook = p.reading!.kind === 'look';
    // design 8.5: a look is proven changed by comparing before and after; nothing changed is not reported as done
    const look = isLook ? await proveLook(deps, change, { screens: p.screens, copy: p.copy!, task: copyTask(change.id, p.copy) }) : null;
    if (look?.hold) return hold(change.id, look.hold);
    const proven: ChangeRecord['proven'] = look ? look.proven : tasksOf(change.id).some((t) => t.role === 'test-writer' && t.status === 'done') ? 'test' : 'not proven';
    if (look) await savePlan(deps, { ...p, proof: look.proof }); // the page shows these two pictures, with Keep and Undo
    const copy = p.copy!;
    if (p.reading!.kind !== 'bug') {
      const note = {
        kind: 'user_wish', change: change.id, wish: change.wish, understanding: p.reading!.understanding, answer: p.answer, overrides: p.reading!.overrides,
        supersedes: p.supersedes, screens: p.screens, version_before: change.before_version, at: change.created, undone_by: null,
      };
      await writeAtomic(pathOf(copy, 'shared/changes', `${change.id}.json`), canonicalJson(note));
    }
    const ops = [...p.reading!.operations, ...tasksOf(change.id).filter((t) => t.status === 'done').flatMap((t) => t.model_ops)];
    const losses = seriousIn(await models.load(paths.live), await models.load(copy)).losses;
    const drops = p.answer === DELETE_IT ? losses.filter((l) => p.covered.losses.includes(l)) : []; // not asked: kept
    if (state.build().store === 'pg' && p.impact?.shape_changed) {
      if (!deps.migrate) return hold(change.id, 'I cannot change the database of this app here.');
      const r = await deps.migrate(await models.load(copy), copy, { ops, drops, yes: drops });
      if (r.status === 'needs-yes' || r.status === 'refused') return hold(change.id, `Your saved entries would not survive it. ${[...r.asks, ...r.refused].join(' ')}`);
    }
    const head = await workspace.commitAll(copy, change.wish, { Change: change.id });
    const changed = (await workspace.changedPaths(copy, p.copy_commit!, head)).filter((f) => (f.path.startsWith('backend/') || !deps.generators.isGenerated(f.path)) && !f.path.startsWith('shared/model/'));
    const files: RecordedFile[] = [];
    for (const f of changed) files.push({ ...f, sha256: f.action === 'write' && await exists(pathOf(copy, f.path)) ? await sha256File(pathOf(copy, f.path)) : null });
    // tests and the note about the change are not the app
    if (!ops.length && !files.some((f) => !f.path.startsWith('tests/') && !f.path.startsWith('shared/changes/'))) return hold(change.id, 'Nothing in your app would be different, so I made no new version.');
    const holder = state.task(p.publish_task!);
    const lease = files.map((f) => f.path);
    if (!(await state.leases.grant(holder.id, lease))) return; // a repair still holds one of these files; asked again at the next tick
    const task: TaskRecord = { ...holder, status: 'publishing', step: 'publishing', screens: p.screens, files, model_ops: ops, lease, holds_lease: true, depends_on: [], brief: { ...holder.brief, proven, what: p.reading!.understanding, drops, yes: drops } };
    await state.saveTask(task);
    await update(change.id, { status: 'publishing', task: task.id, proven, say: 'Checking the whole change before it goes into your app.' });
    push(change.id, task.id);
  }

  /** The gate works while the conductor goes on calling it, so nobody waits here. */
  function push(id: string, task: string): void {
    if (background.has(id)) return;
    background.set(id, deps.gate.submit(task).then((v) => finish(id, v.verdict === 'pass', v.text), (e) => finish(id, false, messageOf(e)))
      .catch((e) => state.log({ kind: 'error', result: 'fail', what: 'change', change: id, message: messageOf(e) })).finally(() => background.delete(id)));
  }
  async function finish(id: string, ok: boolean, why: string): Promise<void> {
    const change = get(id);
    if (change.status !== 'publishing') return;
    const p = await loadPlan(deps, id);
    if (!ok) {
      state.log({ kind: 'gate', result: 'fail', what: 'change', change: id, message: why });
      return hold(id, 'It did not pass all its checks.');
    }
    const version = state.publications().findLast((x) => p.publish_task !== null && x.tasks.includes(p.publish_task))?.app_version ?? state.build().app_version;
    const now = await models.load(paths.live);
    const names = p.restore || p.reading!.kind === 'look' ? [] : notBuilt(change, p, now).map((s) => now.screens[s]?.title ?? s);
    await end(id, 'done', p.restore ? `${version} is ready: the app is as it was in ${p.restore.version}.` : doneText(p.reading!.understanding, version, change.proven, p.reading!.kind === 'look') + (names.length ? stillEmpty(names) : ''), { after_version: version });
  }

  async function checkPublishing(change: ChangeRecord): Promise<void> {
    if (background.has(change.id)) return;
    const p = await loadPlan(deps, change.id);
    if (p.restore) {
      const r = p.restore;
      if (state.build().app_version !== r.from) return finish(change.id, true, ''); // it was finished before a restart
      background.set(change.id, deps.gate.restore(r.version, r.data).then(async () => {
        for (const c of state.changes()) if (c.status === 'done' && c.after_version && number(c.after_version) > number(r.version)) await savePlan(deps, { ...await loadPlan(deps, c.id), undone_by: change.id });
        await finish(change.id, true, '');
      }).catch((e) => finish(change.id, false, messageOf(e))).finally(() => background.delete(change.id)));
      return;
    }
    const task = state.tasks().find((t) => t.id === p.publish_task);
    if (!task) await hold(change.id, 'Its records are incomplete.');
    else if (task.status === 'done') await finish(change.id, true, '');
    else if (['failed', 'blocked', 'cancelled'].includes(task.status)) await finish(change.id, false, task.outcome?.say ?? '');
    else {
      if (task.status !== 'publishing') await state.saveTask({ ...task, status: 'publishing' });
      push(change.id, task.id);
    }
  }
  const number = (v: string) => Number(v.replace(/\D/g, '')) || 0;

  async function step(): Promise<Partial<TaskRecord>[]> {
    let change = state.changes().find((c) => RUNNING.includes(c.status));
    if (!change) {
      const next = state.changes().find((c) => c.status === 'queued');
      if (!next) return [];
      change = await update(next.id, { status: 'planning', before_version: state.build().app_version });
    }
    if (change.status === 'asking') {
      const p = await loadPlan(deps, change.id);
      const q = state.questions().find((x) => x.id === p.question);
      if (!q?.answer) return [];
      await savePlan(deps, { ...p, answer: q.answer });
      if (p.copy && q.answer === LEAVE_IT) {
        await end(change.id, 'cancelled', 'I left it as it is.');
        return [];
      }
      change = await update(change.id, { status: p.copy ? 'building' : 'planning' }); // asked in the middle: go on from there
    }
    if (change.status === 'planning') {
      await plan(change);
      change = get(change.id);
    }
    if (change.status === 'building') return advance(change);
    if (change.status === 'publishing') await checkPublishing(change);
    return [];
  }

  return {
    wish,
    aboutLook,
    async tick() {
      if (busy) return [];
      busy = true;
      try {
        return await step();
      } finally {
        busy = false;
      }
    },
    async settle(task) {
      if (!task.change || task.brief.by_code || task.brief.past || Array.isArray(task.brief.requests)) return;
      if (['failed', 'blocked', 'placeholder'].includes(task.status) && get(task.change).status === 'building') await hold(task.change, `One part could not be made to work: ${task.title}.`);
    },
    async cancel(id) {
      const c = get(id);
      if (c.status === 'done' || c.status === 'cancelled') return;
      if (c.status === 'publishing') throw new HarnessError('too_late', 'This change is going into your app right now. Wait a moment, then use undo.');
      stops.get(id)?.abort(new HarnessError('cancelled', 'The change was cancelled.'));
      await end(id, 'cancelled', 'I dropped this change. Your app is as it was.');
    },
    judge: (task) => judgeInChange(deps, task),
    async retry(id) {
      if (get(id).status !== 'held') return;
      await closeHeld(id, HELD[0]!);
      for (const t of tasksOf(id)) await state.saveTask({ ...t, brief: { ...t.brief, past: true } });
      const p = await loadPlan(deps, id);
      await savePlan(deps, { ...p, reading: null, question: null, answer: null, covered: NOTHING, shape_checked: false, planned: false, copy: null, live_commit: null, copy_commit: null, impact: null, screens: [], supersedes: [], publish_task: null, restore: null, proof: null });
      await update(id, { status: 'queued', task: null, say: 'I will try this again.' });
      await tell(id, 'I will try this again.');
    },
    async idle() {
      await Promise.all(background.values());
    },
  };
}
