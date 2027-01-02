import { describe, expect, it } from 'vitest';
import type { RequestItem, RequestRecord, TaskRecord } from '../../../src/contracts/index.ts';
import { createRequests, guardSharedChange } from '../../../src/changes/index.ts';
import { smallModel, world } from './fakes.ts';

const stepper: RequestItem = { kind: 'component', what: 'a counter', why: 'count boxes', detail: { name: 'Stepper' } };
const chart: RequestItem = { kind: 'component', what: 'a chart', why: 'show boxes', detail: { name: 'Chart' } };
const go = () => new AbortController().signal;
const notes = (decisions: string[]) => ({ summary: 'Added.', decisions, assumptions: [], exceptions: [], states: {}, questions: [] });

async function twoAskers(first: RequestItem, second: RequestItem) {
  const w = await world();
  const service = createRequests(w.deps);
  const [a, b] = [await w.add({ screen: 'SCR-001' }), await w.add({ screen: 'SCR-002' })];
  const answers = [service.make(a, [first], go()), service.make(b, [second], go())];
  await w.settleDown();
  const [task] = await service.tick();
  const fixer = await w.add({ ...task });
  return { w, service, a, b, answers, task: task!, fixer };
}

describe('requests', { timeout: 60_000 }, () => {
  it('two askers of the same thing get one change and the same answer', async () => {
    const { w, service, answers, task, fixer } = await twoAskers(stepper, stepper);
    expect(task).toMatchObject({ role: 'shared-fixer', area: 'look', lease: ['frontend/kit/', 'frontend/theme/'] });
    expect(task.brief!.wanted).toHaveLength(1);
    expect(await service.tick()).toEqual([]);
    await service.settle(fixer, 'done', notes(['component:stepper: use <Stepper value onChange />']), 2);
    for (const a of await Promise.all(answers)) expect(a).toMatchObject({ status: 'answered', revision: 2, text: expect.stringContaining('<Stepper value onChange />') });
    expect(w.revisions).toEqual([expect.objectContaining({ kind: 'shared_note', revision: 2, requests: ['SCR-001', 'SCR-002'] })]);
  });
  it('one bad item does not sink the others, and only its asker is degraded', async () => {
    const { w, service, a, b, answers, fixer } = await twoAskers(stepper, chart);
    await service.settle(fixer, 'done', notes(['component:stepper: use <Stepper />', 'component:chart: not done, too slow']), 2);
    expect((await Promise.all(answers)).map((x) => x.status)).toEqual(['answered', 'refused']);
    expect(w.state.task(a.id).degraded).toEqual([]);
    expect(w.state.task(b.id).degraded).toHaveLength(1);
  });
  it('a batch that fails is tried again one by one, then refused', async () => {
    const { w, service, answers, fixer } = await twoAskers(stepper, chart);
    await w.state.saveTask({ ...fixer, status: 'failed' });
    await service.settle(w.state.task(fixer.id), 'failed', null, null);
    const [alone] = await service.tick();
    expect(alone!.brief!.requests).toHaveLength(1);
    const again = await w.add({ ...alone, status: 'failed' });
    await service.settle(again, 'failed', null, null);
    expect((await answers[0])!.status).toBe('refused');
  });
  it('a field is answered by code through the gate, without a model', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const task = await w.add({ screen: 'SCR-001' });
    const answer = service.make(task, [{ kind: 'field', what: 'length', why: 'show it', detail: { thing: 'Task', field: 'minutes', type: 'whole_number' } }], go());
    await w.settleDown();
    expect(w.state.task(task.id).status).toBe('waiting');
    expect(await service.tick()).toEqual([]);
    expect(await answer).toMatchObject({ status: 'answered', revision: 2 });
    expect(w.applied[0]).toMatchObject({ op: 'field.add', thing: 'Task', field: { name: 'minutes', required: false } });
    expect(w.state.task(task.id).status).toBe('running');
    const there = await service.make(task, [{ kind: 'field', what: 'title', why: 'x', detail: { thing: 'Task', field: 'title' } }], go());
    expect(there).toMatchObject({ status: 'answered', text: expect.stringContaining('already exists') });
    expect(w.submitted).toHaveLength(1);
  });
  it('a need inside the asker’s own folder is refused at once: it would wait for itself', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const fixer = await w.add({ role: 'fixer', lease: ['frontend/kit/'], holds_lease: true });
    expect(await service.make(fixer, [stepper], go())).toMatchObject({ status: 'refused', text: expect.stringContaining('in your own folder') });
    const rule: RequestItem = { kind: 'exception', what: 'a raw font in the kit', why: 'the look names it', detail: { rule: 'HR-02', place: 'frontend/kit/TitleBlock.tsx' } };
    expect(await service.make(w.state.task(fixer.id), [rule], go())).toMatchObject({ status: 'refused' });
    expect(w.state.task(fixer.id).status).not.toBe('waiting');
    expect(await service.tick()).toEqual([]);
  });
  it('a folder another task holds is answered at once; a follow-up runs when it is free', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const kit = await w.add({ role: 'kit', lease: ['frontend/kit/'], holds_lease: true });
    const task = await w.add({ screen: 'SCR-001' });
    expect(await service.make(task, [stepper], go())).toMatchObject({ status: 'answered', text: expect.stringContaining('owned by another task') });
    expect(await service.tick()).toEqual([]);
    await w.state.saveTask({ ...kit, status: 'done', holds_lease: false });
    expect(await service.tick()).toMatchObject([{ role: 'shared-fixer', lease: ['frontend/kit/', 'frontend/theme/'] }]);
    expect(w.state.task(task.id).degraded).toEqual([]);
  });
  it('the time limit counts from the moment of asking and marks the screen degraded', async () => {
    const { w, service, a, answers } = await twoAskers(stepper, stepper);
    await w.clock.advance(14 * 60_000);
    await w.settleDown();
    expect(w.state.task(a.id).status).toBe('waiting');
    await w.clock.advance(60_000);
    expect((await Promise.all(answers)).map((x) => x.status)).toEqual(['timeout', 'timeout']);
    expect(w.state.task(a.id).degraded).toHaveLength(1);
    expect(await service.tick()).toEqual([]);
  });
  const disputed: RequestItem = { kind: 'test_wrong', what: 'the test finds no class with people waiting', why: 'no demo set holds one', book_ref: 'RUL-003.t1' };
  it('a dispute without a screen goes to who may change that very test', async () => {
    const lease = async (asker: Partial<TaskRecord>, item = disputed) => {
      const w = await world();
      await w.put(w.paths.live, 'tests/calls/bookings/bookings.test.ts', "test('RUL-003.t1 cancels', () => {});");
      await w.put(w.paths.live, 'tests/rules/rules.test.ts', "test('RUL-003.t10 counts', () => {});");
      const service = createRequests(w.deps);
      void service.make(await w.add({ screen: null, ...asker }), [item], go());
      await w.settleDown();
      const [judge] = await service.tick();
      return [judge!.area, judge!.lease];
    };
    expect(await lease({ role: 'calls', kind: 'calls', area: 'bookings' })).toEqual(['calls/bookings', ['tests/calls/bookings/']]);
    expect(await lease({ role: 'rules', kind: 'rules' })).toEqual(['rules', ['tests/rules/']]);
    expect(await lease({ role: 'shared-fixer', area: 'behaviour' })).toEqual(['calls/bookings', ['tests/calls/bookings/']]); // found by its line
    expect(await lease({ role: 'calls', area: 'me' }, { ...disputed, what: 'tests/calls/bookings/bookings.test.ts is wrong' })).toEqual(['calls/bookings', ['tests/calls/bookings/']]);
  });
  it('a right test whose demo rows are missing becomes work on the demo data, and the asker waits for that', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const answer = service.make(await w.add({ screen: 'SCR-001' }), [{ ...disputed, book_ref: 'SCR-001.t3' }], go());
    await w.settleDown();
    const [partial] = await service.tick();
    const judge = await w.add({ ...partial, status: 'running' });
    const said = { ...notes(['starting data missing: one booked Booking in CLS-02 for MEM-003']), summary: 'The test is right.' };
    await w.state.saveTask({ ...judge, status: 'done', outcome: { kind: 'done', say: '', notes: said, commit: null } });
    await w.settleDown();
    const [fixer, ...more] = await service.tick();
    expect(more).toEqual([]);
    expect(fixer).toMatchObject({ role: 'shared-fixer', area: 'behaviour', brief: { wanted: [{ what: expect.stringContaining('one booked Booking in CLS-02') }] } });
    expect(fixer!.lease).toContain('shared/demo/');
    await w.state.saveTask({ ...w.state.task(judge.id), copy: null }); // a late save of the judge answers nothing
    await w.settleDown();
    const done = await w.add({ ...fixer, status: 'done' });
    await service.settle(done, 'done', notes([]), 2);
    expect(await answer).toMatchObject({ status: 'answered', revision: 2 });
  });
  it('a test of calls never sees shared/demo, so nobody is asked for more rows there', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const answer = service.make(await w.add({ screen: null, role: 'calls', area: 'bookings' }), [disputed], go());
    await w.settleDown();
    const [judge] = await service.tick();
    await service.settle(await w.add({ ...judge, files: [] }), 'done', notes(['starting data missing: one booked Booking']), null);
    expect(await answer).toMatchObject({ status: 'answered', text: expect.stringContaining('The test stands') });
    expect(await service.tick()).toEqual([]);
  });
  it('the builder asks the judge by itself: several tests in one task, no time limit, and it costs the worker no dispute', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const t = await w.add({ screen: 'SCR-001' });
    const r = await service.dispute(t, ['SCR-001.test.1', 'SCR-001.test.2'].map((id) => ({ kind: 'test_wrong', what: `${id} fails`, why: 'it looks in the demo data', book_ref: id, detail: { name: id, got: 'nothing' } })));
    const [judge] = await service.tick();
    expect(judge).toMatchObject({ kind: 'tests', role: 'test-writer', screen: 'SCR-001', lease: ['tests/SCR-001/'], title: 'Are 2 tests of SCR-001 right?', brief: { strong: true, not_by: t.id } });
    const task = await w.add({ ...judge });
    await w.clock.advance(60 * 60_000);
    await service.tick();
    const saved = () => (w.state.requests() as RequestRecord[]).find((x) => x.id === r.id)!;
    expect(saved().status).toBe('working');
    await service.settle({ ...task, files: [] }, 'done', notes([]), null);
    expect(saved()).toMatchObject({ status: 'answered', answer: 'The test stands: Added.' });
    expect(w.state.task(t.id)).toMatchObject({ disputes: 0, degraded: [] });
  });
  it('a disputed test goes to a strong worker that did not write the screen; the limit holds', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const task = await w.add({ screen: 'SCR-001' });
    const item: RequestItem = { kind: 'test_wrong', what: 'T-1 is wrong', why: 'the book says 3', book_ref: 'SCR-001.t1' };
    await w.state.saveFault({ id: 'flt_1', key: 'k', group: 'g', screen: 'SCR-001', check: 'T-1', file: null, symbol: null, code: 'assert.values', message: 'not equal', expected: 'ord-214', got: 'order_9', book_lines: [], sorted_as: 'unsorted', status: 'open', attempts: 1, first_seen: '2027-01-01T00:00:00Z', last_seen: '2027-01-01T00:00:00Z' } as never);
    const answer = service.make(task, [item], go());
    await w.settleDown();
    const [judge] = await service.tick();
    expect(judge).toMatchObject({ role: 'test-writer', lease: ['tests/SCR-001/'], brief: { strong: true, not_by: task.id, dispute: { last_run: [{ test: 'T-1', expected: 'ord-214', got: 'order_9' }] } } });
    await service.settle(await w.add({ ...judge }), 'done', notes([]), null);
    expect(await answer).toMatchObject({ status: 'answered', text: expect.stringContaining('The test stands') });
    expect((await service.make(task, [item], go())).status).toBe('refused');
  });
  it('a dispute that was right does not use up the limit: the new test may be wrong too', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const task = await w.add({ screen: 'SCR-001' });
    const item: RequestItem = { kind: 'test_wrong', what: 'T-1 is wrong', why: 'the book says 3', book_ref: 'SCR-001.t1' };
    const ask = async (files: TaskRecord['files']) => {
      const answer = service.make(w.state.task(task.id), [item], go());
      await w.settleDown();
      const [judge] = await service.tick();
      await service.settle(await w.add({ ...judge, files }), 'done', notes([]), null);
      return (await answer).text;
    };
    expect(await ask([{ path: 'tests/SCR-001/screen.spec.ts', action: 'write', sha256: 'x' }])).toContain('The test was wrong and is changed');
    expect(w.state.task(task.id)).toMatchObject({ requests: 1, disputes: 0 });
    expect(await ask([])).toContain('The test stands');
    expect(w.state.task(task.id)).toMatchObject({ requests: 2, disputes: 1 });
    expect((await service.make(w.state.task(task.id), [item], go())).status).toBe('refused');
  });
  it('the judge of a test of calls may change that test', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const task = await w.add({ role: 'calls', kind: 'calls', area: 'tasks' });
    void service.make(task, [{ kind: 'test_wrong', what: 'line 35 looks at a promise', why: 'no handler can pass it', book_ref: 'OP-003' }], go());
    await w.settleDown();
    const [judge] = await service.tick();
    expect(judge).toMatchObject({ role: 'test-writer', area: 'calls/tasks', lease: ['tests/calls/tasks/'] });
  });
  it('a worker that asks for what the runtime does is told how, and nobody is started for it', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const task = await w.add({ screen: 'SCR-001', role: 'calls' });
    const digits: RequestItem = { kind: 'call', what: 'send.code answers the six digits as code', why: 'to store them', detail: { name: 'send.code' } };
    const answer = await service.make(task, [digits], go());
    expect(answer).toMatchObject({ status: 'answered', text: expect.stringContaining('send.checkCode') });
    expect(answer.text).toContain('{ ok, id, digits }');
    const table = await service.make(w.state.task(task.id), [{ kind: 'field', what: 'where a sent code is kept', why: 'to check it', detail: { thing: 'SignInCode', field: 'code' } }], go());
    expect(table).toMatchObject({ status: 'refused', text: expect.stringContaining('Add no thing or field for codes') });
    expect(w.state.task(task.id).degraded.length).toBeLessThanOrEqual(1);
    expect(await service.tick()).toEqual([]);
  });
  it('a request to add a failure to a call that exists adds it, and the handler is written for it', async () => {
    const w = await world();
    const service = createRequests(w.deps);
    const task = await w.add({ screen: 'SCR-001' });
    const name = Object.keys(smallModel().calls)[0]!;
    const plain = await service.make(task, [{ kind: 'call', what: `the call ${name}`, why: 'to use it', detail: { name } }], go());
    expect(plain).toMatchObject({ status: 'answered', text: expect.stringContaining('already exists') });
    const ask: RequestItem = { kind: 'call', what: `Add the failure code class_started (409, "the class has started") to ${name}, with its words: "This class has started. You cannot cancel it now."`, why: 'the book refuses after the start', detail: { name } };
    const answer = service.make(w.state.task(task.id), [ask], go());
    await w.settleDown();
    const [fix] = await service.tick();
    expect(fix).toMatchObject({ role: 'shared-fixer', area: 'behaviour' });
    const ops = fix!.model_ops!;
    expect(ops[0]).toMatchObject({ op: 'call.change', call: name, errors: { class_started: { status: 409 } } });
    expect(ops.filter((o) => o.op === 'word.add').every((o) => String(o.key).endsWith('.class_started'))).toBe(true);
    await service.settle(await w.add({ ...fix }), 'done', notes([`call:${name.toLowerCase()}: fail('class_started')`]), 2);
    expect((await answer).status).toBe('answered');
  });
  it('a library goes to the operator and nothing is installed', async () => {
    const w = await world();
    const answer = await createRequests(w.deps).make(await w.add({}), [{ kind: 'library', what: 'charts-lib', why: 'x' }], go());
    expect(answer).toMatchObject({ status: 'refused', text: expect.stringContaining('operator') });
  });
  it('a pause ends the wait, and the same words afterwards find the open request again', async () => {
    const { w, service, a, answers, fixer } = await twoAskers(stepper, stepper);
    Object.assign(w.state.build(), { status: 'paused' });
    await w.state.saveTask(w.state.task(a.id)); // any event of the build is heard
    for (const x of await Promise.all(answers)) expect(x).toMatchObject({ status: 'timeout', text: expect.stringContaining('paused while you waited') });
    Object.assign(w.state.build(), { status: 'running' });
    const asked = w.state.requests().length;
    const later = service.make(w.state.task(a.id), [stepper], go());
    await w.settleDown();
    expect(w.state.requests()).toHaveLength(asked);
    await service.settle(fixer, 'done', notes(['component:stepper: use <Stepper />']), 2);
    expect(await later).toMatchObject({ status: 'answered', text: expect.stringContaining('<Stepper />') });
  });
  it('after a restart an open request is asked again on the same clock, and lost work is handed out again', async () => {
    const { w, a } = await twoAskers(stepper, chart);
    await w.clock.advance(5 * 60_000);
    const fresh = createRequests(w.deps);
    void fresh.make(w.state.task(a.id), [stepper], go());
    await w.settleDown();
    expect(w.state.requests()).toHaveLength(2);
  });
  it('a part that returns to an earlier content is frozen and one strong fixer takes it', async () => {
    const w = await world();
    const file = 'frontend/kit/Stepper.tsx';
    for (const [i, body] of ['A', 'B', 'A'].entries()) {
      w.history[`k${i}:${file}`] = body;
      w.revisions.push({ kind: 'shared_note', revision: i, commit: `k${i}`, files: [file], requests: [`SCR-00${i + 1}`], at: '' });
    }
    const service = createRequests(w.deps);
    expect((await service.make(await w.add({}), [stepper], go())).text).toContain('takes no more changes');
    const [task] = await service.tick();
    expect(task).toMatchObject({ role: 'fixer', brief: { strong: true } });
    await w.add({ ...task });
    expect(await service.tick()).toEqual([]);
  });
  it('refuses a shared change that removes an export or a model ID', async () => {
    const w = await world();
    const after = `${w.paths.work}/after`;
    await w.put(after, 'frontend/kit/Button.tsx', 'export const PressButton = () => null;\n');
    const model = smallModel();
    delete model.things.Task!.fields.title;
    const problems = await guardSharedChange({ beforeDir: w.paths.live, afterDir: after, files: ['frontend/kit/Button.tsx'], before: smallModel(), after: model });
    expect(problems.map((p) => p.symbol)).toEqual(['Button', 'field Task.title']);
  });
});
