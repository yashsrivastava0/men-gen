/** The request service: saves needs, waits for their answer, hands work to code, fixers or the operator (design 4.11). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DoneNotes, RequestItem, RequestRecord, RequestService, SharedArea, TaskRecord } from '../../contracts/index.ts';
import { FINAL_STATUSES } from '../../contracts/index.ts';
import { contains, listFiles, messageOf, newId } from '../../core/index.ts';
import type { ChangesDeps } from '../deps.ts';
import { fullTask, list } from '../deps.ts';
import { answerByCode, asksForMore, runtimeAnswer } from './answer-by-code.ts';
import type { Wanted } from './batch.ts';
import { ANSWER_FORMAT, areasOf, batchRequests, failedTasksOf, wantedOf } from './batch.ts';
import { freezeTasks, frozenParts } from './freeze.ts';
import type { Frozen } from './freeze.ts';
import { answersFrom, noteFor, useInstead } from './settle.ts';
import { keyOf, nameOf, sortItem, targetOf } from './sort.ts';

/** The line of `done.decisions` a judge writes (context `judging`). */
const MISSING_ROWS = /^\W*starting data missing\W*:\s*(.+)/is;
const UPHELD = 'The test was wrong and is changed';

type Status = RequestRecord['status'];
export interface ExceptionRow { rule: string; place: string; why: string; screen: string | null; request_id: string }
export interface RequestServiceMore extends RequestService {
  /** house rules that were let go, for the preview report */
  exceptions(): ExceptionRow[];
  /** parts that take no more requests */
  frozen(): Promise<Frozen[]>;
}

/** Not an answer: the request stays open, and the same words find it again (`again` in make). */
const PAUSED = 'The build was paused while you waited. This is still being made: make the same request again.';

export function createRequests(deps: ChangesDeps): RequestServiceMore {
  const { state, clock, config } = deps;
  const waiters = new Map<string, (r: RequestRecord) => void>();
  const handedOut = new Set<string>();
  const submitted = new Set<string>();
  const limitMs = config.settings.request.timeout_min * 60_000;
  const get = (id: string) => state.requests().find((r) => r.id === id);
  const isOpen = (r: RequestRecord) => r.status === 'open' || r.status === 'working';
  const isFollowUp = (r: RequestRecord) => r.items.some((i) => i.detail?.follow_up === true);
  /** nobody is waiting in a conversation for this one, so it has no time limit */
  const byBuilder = (r: RequestRecord) => r.items.some((i) => i.detail?.by_builder === true);
  const age = (r: RequestRecord) => clock.now().getTime() - Date.parse(r.made);

  async function finish(r: RequestRecord, status: Status, answer: string, revision: number | null = null): Promise<void> {
    const done: RequestRecord = { ...r, status, answer, revision, answered: clock.now().toISOString() };
    await state.saveRequest(done);
    handedOut.delete(r.id);
    state.log({ kind: 'decision', result: status === 'answered' ? 'ok' : 'fail', what: 'request', request: r.id, task: r.task, answer });
    if ((status === 'refused' && r.area !== 'operator' && r.area !== 'dispute') || status === 'timeout') await markDegraded(r, answer);
    waiters.get(r.id)?.(done);
  }

  async function markDegraded(r: RequestRecord, why: string): Promise<void> {
    if (isFollowUp(r) || byBuilder(r)) return;
    const task = state.tasks().find((t) => t.id === r.task);
    if (!task) return;
    const line = `${r.items.map(nameOf).join(', ')}: ${why}`;
    if (!task.degraded.includes(line)) await state.saveTask({ ...task, degraded: [...task.degraded, line] });
  }

  function heldBy(item: RequestItem, asker: string): string | null {
    const target = targetOf(item);
    return state.tasks().find((t) => t.id !== asker && t.holds_lease && t.role !== 'shared-fixer' && !FINAL_STATUSES.includes(t.status)
      && t.lease.some((l) => contains(l, target) || contains(target, l)))?.id ?? null;
  }

  async function save(task: TaskRecord, area: RequestRecord['area'], items: RequestItem[], made = clock.now().toISOString()): Promise<RequestRecord> {
    const r: RequestRecord = { id: newId('req'), task: task.id, screen: task.screen, area, items, status: 'open', answer: null, revision: null, made, answered: null };
    await state.saveRequest(r);
    return r;
  }

  async function make(task: TaskRecord, items: RequestItem[], signal: AbortSignal): ReturnType<RequestService['make']> {
    signal.throwIfAborted();
    if (!items.length) return { status: 'refused', text: 'error bad_args: a request needs at least one item. Name what you need and why.', revision: null };
    if (task.requests >= config.settings.request.max) {
      return { status: 'refused', text: `error refused: this task already made ${task.requests} requests, the most allowed. ${useInstead(items.map(nameOf).join(', '))}`, revision: null };
    }
    const says: { status: Status; say: string; revision: number | null }[] = [];
    const waiting: RequestRecord[] = [];
    const groups = new Map<RequestRecord['area'], RequestItem[]>();
    const add = (area: RequestRecord['area'], item: RequestItem) => groups.set(area, [...(groups.get(area) ?? []), item]);
    const model = await deps.models.load(task.copy ?? deps.paths.live).catch(() => deps.models.load(deps.paths.live));
    const frozen = await frozenParts(deps);
    let disputes = 0;
    const own = state.requests().filter((r) => r.task === task.id);

    for (let item of items) {
      const where = sortItem(item);
      const again = own.find((r) => isOpen(r) && r.items.some((i) => keyOf(i) === keyOf(item))); // asked before a restart: the clock goes on
      // In the asker's own folder nobody else may write while the asker waits: waiting would end only at the time limit.
      if (!task.change && (where === 'look' || where === 'behaviour') && task.lease.some((l) => contains(l, targetOf(item)))) {
        const say = `${targetOf(item)} is in your own folder: nobody else can change it while you hold it. Change it yourself, or leave it and say so in done under questions.`;
        await finish(again ?? await save(task, where, [item]), 'refused', say);
        says.push({ status: 'refused', say, revision: null });
        continue;
      }
      if (again) {
        if (!waiting.includes(again)) waiting.push(again);
        continue;
      }
      if (where === 'operator') {
        const say = `No library is installed during a build. It is noted for the operator. ${useInstead(nameOf(item))}`;
        await finish(await save(task, 'operator', [item]), 'refused', say);
        says.push({ status: 'refused', say, revision: null });
        continue;
      }
      if (where === 'dispute') {
        disputes += 1;
        if (task.disputes + disputes > config.settings.task.disputes_max) {
          says.push({ status: 'refused', say: 'The test stands: this task has used all its disputes. Make the screen do what the book line says.', revision: null });
          continue;
        }
        add('dispute', item);
        continue;
      }
      if (where === 'code') {
        const answer = answerByCode(model, item);
        if (answer.kind !== 'ops') {
          const status: Status = answer.kind === 'already' ? 'answered' : 'refused';
          await finish(await save(task, 'code', [item]), status, answer.say);
          says.push({ status, say: answer.say, revision: null });
          continue;
        }
        add(task.change ? 'behaviour' : 'code', item);
        continue;
      }
      const runtime = item.kind === 'call' ? runtimeAnswer(nameOf(item)) : null;
      if (runtime) {
        await finish(again ?? await save(task, where, [item]), 'answered', runtime);
        says.push({ status: 'answered', say: runtime, revision: null });
        continue;
      }
      const there = item.kind === 'call' ? model.calls[nameOf(item)] : undefined;
      if (there && !task.change && !asksForMore(there, item)) {
        const say = `The call ${nameOf(item)} already exists. Use it from @generated/calls. If it must do more, ask again and say what: detail.errors, detail.input or detail.output.`;
        await finish(await save(task, where, [item]), 'answered', say);
        says.push({ status: 'answered', say, revision: null });
        continue;
      }
      // a call that grows is written where its handler lies
      if (there) item = { ...item, detail: { ...item.detail, area: there.area } };
      const ice = frozen.find((f) => contains(targetOf(item), f.file));
      if (ice) {
        const say = `${ice.file} takes no more changes: ${ice.why}. Use it as it is now.`;
        await finish(await save(task, where, [item]), 'refused', say);
        says.push({ status: 'refused', say, revision: null });
        continue;
      }
      if (!task.change && heldBy(item, task.id)) {
        const say = `${targetOf(item)} is owned by another task now. Go on with what exists and note it in done; it is added later.`;
        await finish(await save(task, where, [item]), 'answered', say);
        await save(task, where, [{ ...item, detail: { ...item.detail, follow_up: true } }]);
        says.push({ status: 'answered', say, revision: null });
        continue;
      }
      add(where, item);
    }
    // look and behaviour asked in one call are one request: one copy, one publication (design 4.11, step 5)
    const look = groups.get('look');
    const behaviour = groups.get('behaviour');
    if (look && behaviour) {
      groups.set('behaviour', [...behaviour, ...look]);
      groups.delete('look');
    }
    for (const [area, wants] of groups) waiting.push(await save(task, area, wants));
    task.requests += 1;
    task.disputes += disputes;
    if (waiting.length) Object.assign(task, { status: 'waiting', waiting_on: waiting[0]!.id, step: 'waiting for a shared part' });
    await state.saveTask({ ...task });

    try {
      for (const r of waiting) {
        const end = await answered(r, signal);
        // The limit is for arguing with right tests. Who was right keeps the right to say so again: the new test may be wrong too.
        if (r.area === 'dispute' && end.status === 'answered' && end.answer?.startsWith(UPHELD)) task.disputes = Math.max(0, task.disputes - r.items.length);
        says.push({ status: end.status, say: end.answer ?? '', revision: end.revision });
      }
    } finally {
      const saved = state.tasks().find((t) => t.id === task.id);
      if (saved) task.degraded = [...saved.degraded];
      if (waiting.length && saved?.status === 'waiting') {
        Object.assign(task, { status: 'running', waiting_on: null, step: 'building' });
        await state.saveTask({ ...task });
      }
    }
    const worst = (['timeout', 'refused', 'answered'] as const).find((s) => says.some((x) => x.status === s)) ?? 'answered';
    const revision = says.reduce<number | null>((max, s) => (s.revision !== null && s.revision > (max ?? 0) ? s.revision : max), null);
    const lines = says.map((s) => `request: ${s.status === 'answered' ? 'done' : s.status}${s.revision ? `, revision ${s.revision}` : ''}. ${s.say}`);
    if (revision !== null) lines.push('Your copy updates after this reply.');
    return { status: worst, text: lines.join('\n'), revision };
  }

  /** Waits for the answer or for the time limit, counted from the moment of asking. */
  async function answered(r: RequestRecord, signal: AbortSignal): Promise<RequestRecord> {
    const now = get(r.id);
    if (now && !isOpen(now)) return now;
    const stop = new AbortController();
    const both = AbortSignal.any([signal, stop.signal]);
    const reply = new Promise<RequestRecord>((resolve) => waiters.set(r.id, resolve));
    // a worker that waits is in the middle of a turn: without this a paused build only ended when the time was up
    let quit = (): void => {};
    const paused = new Promise<RequestRecord>((resolve) => {
      const look = (): void => { if (state.build().status === 'paused') resolve({ ...(get(r.id) ?? r), status: 'timeout', answer: PAUSED, revision: null }); };
      quit = state.subscribe(look);
      look();
    });
    const late = clock.sleep(Math.max(0, limitMs - age(r)), both).then(async () => {
      const last = get(r.id) ?? r;
      if (isOpen(last)) await finish(last, 'timeout', `It took longer than ${config.settings.request.timeout_min} minutes. ${useInstead(r.items.map(nameOf).join(', '))}`);
      return get(r.id) ?? last;
    });
    try {
      return await Promise.race([reply, late, paused]);
    } finally {
      quit();
      waiters.delete(r.id);
      stop.abort();
      late.catch(() => undefined); // the timer was stopped on purpose
    }
  }

  function submit(task: TaskRecord): void {
    if (submitted.has(task.id)) return;
    submitted.add(task.id);
    void deps.gate.submit(task.id).then(
      (v) => (v.verdict === 'pass' ? settle(state.task(task.id), 'done', { ...emptyNotes, summary: task.title }, null) : failed(task.id, v.text)),
      (e) => failed(task.id, messageOf(e)),
    ).catch((e) => state.log({ kind: 'error', result: 'fail', what: 'request', task: task.id, message: messageOf(e) }));
  }

  async function failed(id: string, why: string): Promise<void> {
    await state.saveTask({ ...state.task(id), status: 'failed', step: 'failed', outcome: { kind: 'failed', say: why, notes: null, commit: null } });
    await settle(state.task(id), 'failed', { ...emptyNotes, summary: why }, null);
  }

  /** Fields and texts: checked operations, published by the gate as one small change (no model). */
  async function answerWithCode(): Promise<void> {
    const open = state.requests().filter((r) => r.status === 'open' && r.area === 'code');
    if (!open.length) return;
    const tasks = state.tasks();
    const model = await deps.models.load(deps.paths.live);
    const alone = open.filter((r) => failedTasksOf(tasks, r.id).length > 0);
    for (const group of [open.filter((r) => !alone.includes(r)), ...alone.map((r) => [r])]) {
      let next = model;
      const ops = [];
      const taken: { r: RequestRecord; use: string }[] = [];
      for (const r of group) {
        const answers = r.items.map((i) => answerByCode(next, i));
        const mine = answers.flatMap((a) => (a.kind === 'ops' ? a.ops : []));
        const says = answers.map((a) => (a.kind === 'ops' ? a.use : a.say)).join(' | ');
        if (!mine.length) {
          await finish(r, answers.some((a) => a.kind === 'refused') ? 'refused' : 'answered', says, state.build().shared_revision);
          continue;
        }
        const result = deps.models.apply(next, mine, { actor: 'request', by: 'harness', add_only: true, user_change: false });
        if (!result.ok) {
          await finish(r, 'refused', `${result.why} ${useInstead(r.items.map(nameOf).join(', '))}`);
          continue;
        }
        next = result.model;
        ops.push(...mine);
        taken.push({ r, use: says });
      }
      if (!taken.length) continue;
      const task = fullTask(deps, {
        status: 'publishing', step: 'publishing', title: `Added ${taken.map((t) => t.r.items.map(nameOf).join(', ')).join(', ')}`,
        area: 'behaviour', model_ops: ops, base_commit: await deps.workspace.head(deps.paths.live),
        brief: { by_code: true, how: taken.map((t) => t.use).join(' | '), requests: taken.map((t) => t.r.id), use: Object.fromEntries(taken.map((t) => [t.r.id, t.use])) },
      });
      await state.saveTask(task);
      for (const t of taken) await state.saveRequest({ ...t.r, status: 'working' });
      submit(task);
    }
  }

  /** Where the disputed tests lie. A worker without a screen sees them: the file it names, else its own area's folder, else the file that holds the line. */
  async function disputedFolders(r: RequestRecord): Promise<string[]> {
    if (r.screen) return [`tests/${r.screen}/`];
    const asker = state.tasks().find((t) => t.id === r.task);
    const own = asker?.role === 'rules' ? 'tests/rules/' : asker?.role === 'calls' && asker.area ? `tests/calls/${asker.area}/` : null;
    const files = (await listFiles(join(deps.paths.live, 'tests')).catch(() => [])).map((f) => `tests/${f}`).filter((f) => !f.startsWith('tests/generated/') && /\.(test|spec)\.tsx?$/.test(f));
    const folderOf = (file: string): string => file.split('/').slice(0, file.startsWith('tests/calls/') ? 3 : 2).join('/') + '/';
    const out = new Set<string>();
    for (const item of r.items) {
      const said = `${item.what} ${item.why} ${JSON.stringify(item.detail ?? {})}`;
      const named = files.filter((f) => said.includes(f));
      if (!named.length && !own) {
        const line = new RegExp(`(?<![\\w.-])${(item.book_ref ?? '').replace(/[^\w.-]/g, '').replaceAll('.', '\\.')}(?![\\w-])`);
        for (const f of item.book_ref ? files : []) if (line.test(await readFile(join(deps.paths.live, f), 'utf8'))) named.push(f);
      }
      for (const f of named.length ? named.map(folderOf) : own ? [own] : []) out.add(f);
    }
    return out.size ? [...out].sort() : ['tests/journeys/'];
  }

  /** The judge says the test is right and only the demo data lacks its rows: the same request goes to who may write them, and its asker waits on. */
  async function askForData(r: RequestRecord, rows: string): Promise<void> {
    const lines = r.items.map((i) => i.book_ref ?? nameOf(i));
    const item: RequestItem = {
      kind: 'rule_wrong', what: `Demo rows are missing in shared/demo/: ${rows}`, book_ref: lines[0]!,
      why: `The test of ${lines.join(', ')} is right and looks for rows that no demo set holds. Add those rows only; change no rule and no handler for it.`,
      detail: { name: `demo data for ${lines.join(', ')}`, demo: true, ...(byBuilder(r) ? { by_builder: true } : {}) },
    };
    handedOut.delete(r.id);
    await state.saveRequest({ ...r, area: 'behaviour', status: 'open', items: [item] });
    state.log({ kind: 'decision', result: 'ok', what: 'demo data asked for', request: r.id, task: r.task, rows });
  }

  async function disputeTask(r: RequestRecord): Promise<Partial<TaskRecord>> {
    const item = r.items[0]!;
    const lease = await disputedFolders(r);
    const area = r.screen ? null : lease[0]!.replace(/^tests\/|\/$/g, '');
    const of = r.screen ?? (area!.startsWith('calls/') ? `the ${area!.slice(6)} calls` : `the ${area}`);
    // what the test was given in its last run: without it the judge reads only what the test means to do
    const text = JSON.stringify(r.items);
    const seen = state.faults().filter((f) => f.status === 'open' && f.screen === r.screen && f.check && text.includes(f.check)).map((f) => ({ test: f.check, expected: f.expected, got: f.got, message: f.message }));
    return {
      kind: 'tests', role: 'test-writer', screen: r.screen, area, priority: 0,
      lease, title: r.items.length > 1 ? `Are ${r.items.length} tests of ${of} right?` : `Is the test for ${nameOf(item)} right?`,
      brief: {
        requests: [r.id], strong: true, not_by: r.task, areas: [], dispute: { items: r.items, screen: r.screen, ...(seen.length ? { last_run: seen } : {}) },
        goal: 'Judge the test against the book line only, and whether its last run could ever pass: a test that means the right thing and looks at the wrong row is wrong. Its starting data belongs to the test: one that looks for rows nobody wrote is wrong, and gets rows of its own. Wrong: change it, same line number, and it must still fail on the placeholder. Right: leave it and say why in done.summary.',
      },
    };
  }

  /** Inside a user's change every need goes to the editor, into the change copy (design 4.10). */
  function editorTask(change: string, rows: RequestRecord[], asker: TaskRecord): Partial<TaskRecord> {
    const items = rows.flatMap((r) => r.items);
    return {
      kind: 'change', role: 'editor', change, priority: 0,
      lease: ['shared/calls/', 'shared/rules/', 'shared/demo/', 'frontend/kit/', 'frontend/theme/'],
      title: `Shared parts for ${items.map(nameOf).join(', ')}`, screens: [...new Set(rows.flatMap((r) => (r.screen ? [r.screen] : [])))],
      brief: { requests: rows.map((r) => r.id), wanted: items.map((i) => ({ key: keyOf(i), kind: i.kind, name: nameOf(i), what: i.what, why: i.why, detail: i.detail ?? {} })), areas: [], change_copy: asker.brief.change_copy, answer_format: ANSWER_FORMAT },
    };
  }

  /** Brings the records in line after a restart: lost tasks, finished tasks nobody settled, old requests. */
  async function reconcile(): Promise<void> {
    for (const task of state.tasks()) {
      if (task.brief.by_code !== true || !list(task.brief.requests).length || submitted.has(task.id)) continue;
      if (task.status === 'publishing' || task.status === 'pending') {
        if (task.status === 'pending') await state.saveTask({ ...task, status: 'publishing' });
        submit(task);
      }
    }
    for (const r of state.requests().filter(isOpen)) {
      if (!isFollowUp(r) && !byBuilder(r) && age(r) > limitMs) {
        await finish(r, 'timeout', `It took longer than ${config.settings.request.timeout_min} minutes. ${useInstead(r.items.map(nameOf).join(', '))}`);
        continue;
      }
      if (r.status !== 'working') continue;
      const carriers = state.tasks().filter((t) => list(t.brief.requests).includes(r.id) && (r.area === 'dispute' || t.brief.dispute === undefined));
      if (carriers.length) handedOut.delete(r.id);
      const last = carriers.at(-1);
      if (!last && !handedOut.has(r.id)) await state.saveRequest({ ...r, status: 'open' });
      else if (last && (FINAL_STATUSES.includes(last.status) || last.status === 'blocked')) await settle(last, last.status === 'done' ? 'done' : 'failed', last.outcome?.notes ?? null, null);
    }
  }

  async function tick(): Promise<Partial<TaskRecord>[]> {
    await reconcile();
    await answerWithCode();
    const out: Partial<TaskRecord>[] = [];
    const open = state.requests().filter((r) => r.status === 'open' && r.area !== 'code' && r.area !== 'operator');
    const taskOf = (r: RequestRecord) => state.tasks().find((t) => t.id === r.task);
    const inChange = new Map<string, RequestRecord[]>();
    const shared: RequestRecord[] = [];
    for (const r of open) {
      const asker = taskOf(r);
      if (asker?.change) inChange.set(asker.change, [...(inChange.get(asker.change) ?? []), r]);
      else if (r.area === 'dispute') out.push(await disputeTask(r));
      else shared.push(r);
    }
    for (const [change, rows] of inChange) out.push(editorTask(change, rows, taskOf(rows[0]!)!));
    if (shared.length) out.push(...await batchRequests(deps, shared, await deps.models.load(deps.paths.live)));
    for (const id of out.flatMap((t) => list(t.brief?.requests))) {
      const r = get(id);
      if (!r) continue;
      handedOut.add(id);
      await state.saveRequest({ ...r, status: 'working' });
    }
    out.push(...freezeTasks(deps, await frozenParts(deps)));
    return out;
  }

  async function settle(task: TaskRecord, verdict: 'done' | 'failed', notes: DoneNotes | null, revision: number | null): Promise<void> {
    const mine = list(task.brief.requests).map(get).filter((r): r is RequestRecord => !!r && isOpen(r));
    if (verdict === 'failed') {
      for (const r of mine) {
        if (task.brief.dispute !== undefined && r.area !== 'dispute') continue;
        const failures = failedTasksOf(state.tasks(), r.id);
        const wasAlone = list(task.brief.requests).length === 1;
        if (r.area === 'dispute') await finish(r, 'refused', 'The test stands: nobody could show that it is wrong. Make the screen do what the book line says.');
        else if (wasAlone || failures.length > 1) await finish(r, 'refused', `It could not be made to work: ${notes?.summary ?? task.outcome?.say ?? 'it failed its checks'}. ${useInstead(r.items.map(nameOf).join(', '))}`);
        else await state.saveRequest({ ...r, status: 'open' }); // it goes alone next time, so one bad need does not sink the others
      }
      return;
    }
    const built = task.change ? null : (revision ?? state.publications().findLast((p) => p.tasks.includes(task.id) && p.revision !== null)?.revision ?? state.build().shared_revision);
    if (task.role === 'test-writer') {
      const changed = task.files.length > 0;
      // tests of calls get the rows of the book and their own, never those of shared/demo: more of these would not help them
      const rows = changed || task.area?.startsWith('calls/') ? undefined : (notes?.decisions ?? []).map((l) => MISSING_ROWS.exec(l)?.[1]).find(Boolean);
      for (const r of mine) {
        if (r.area !== 'dispute') continue; // handed on already: whoever writes the demo data answers it
        if (rows) await askForData(r, rows);
        else await finish(r, 'answered', `${changed ? UPHELD : 'The test stands'}: ${notes?.summary ?? ''}`.trim(), built);
      }
      return;
    }
    const wanted = (task.brief.wanted as Wanted[] | undefined) ?? wantedOf(mine);
    const uses = (task.brief.use ?? {}) as Record<string, string>;
    const answers = task.brief.by_code ? mine.map((r) => ({ key: keyOf(r.items[0]!), ok: true, say: uses[r.id] ?? '' })) : answersFrom(wanted, notes);
    if (built !== null && mine.length && !state.revisions().some((n) => n.revision === built && n.change === task.id)) {
      const commit = task.outcome?.commit ?? await deps.workspace.head(deps.paths.live);
      await state.addRevision(noteFor(task, notes, answers, mine, built, commit, clock.now().toISOString()));
    }
    for (const r of mine) {
      const keys = r.items.map(keyOf);
      const own = answers.filter((a) => keys.includes(a.key));
      const bad = own.filter((a) => !a.ok);
      const good = own.filter((a) => a.ok).map((a) => `use: ${a.say}`);
      if (bad.length) await finish(r, 'refused', [...good, ...bad.map((a) => `not done: ${a.say}. ${useInstead(a.key.split(':').slice(1).join(':'))}`)].join('\n'), built);
      else await finish(r, 'answered', good.join('\n') || (notes?.summary ?? task.title), built);
    }
  }

  // The conductor settles shared fixers. Judges of a test, editors and strong fixers are settled when their task ends.
  state.subscribe((e) => {
    if (e.type !== 'task.changed' || !e.task) return;
    const task = state.tasks().find((t) => t.id === e.task);
    if (!task || (task.role === 'shared-fixer' && !task.brief.by_code) || submitted.has(task.id) || !list(task.brief.requests).length) return;
    if (task.status !== 'done' && task.status !== 'failed' && task.status !== 'blocked' && task.status !== 'cancelled') return;
    settle(task, task.status === 'done' ? 'done' : 'failed', task.outcome?.notes ?? null, null)
      .catch((error) => state.log({ kind: 'error', result: 'fail', what: 'request', task: task.id, message: messageOf(error) }));
  });

  return {
    make, tick, settle,
    dispute: (task, items) => save(task, 'dispute', items.map((i) => ({ ...i, kind: 'test_wrong' as const, detail: { ...i.detail, by_builder: true } }))),
    open: (area: SharedArea) => state.requests().filter((r) => isOpen(r) && areasOf(r).includes(area)),
    exceptions: () => state.requests().filter((r) => r.status === 'answered' && !isFollowUp(r)).flatMap((r) => r.items.filter((i) => i.kind === 'exception').map((i) => ({
      rule: nameOf(i), place: String(i.detail?.place ?? ''), why: i.why, screen: r.screen, request_id: r.id,
    }))),
    frozen: () => frozenParts(deps),
  };
}

const emptyNotes: DoneNotes = { summary: '', decisions: [], assumptions: [], exceptions: [], states: {}, questions: [] };
