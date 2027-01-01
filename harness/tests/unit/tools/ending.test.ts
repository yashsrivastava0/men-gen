import { describe, expect, it } from 'vitest';
import { bench } from './bench.ts';

const FILE = { path: 'frontend/screens/SCR-006/a.ts', content: 'a\n' };
const NOTES = { summary: 'The order screen.', states: { loading: 'bones', empty: 'a line', error: 'a card', offline: 'a bar' } };

describe('done (design 5.3)', () => {
  it('names an exception nobody approved and does not reach the gate; "none" is no exception', async () => {
    const b = await bench();
    await b.run('write', FILE);
    const r = await b.run('done', { summary: 'x', exceptions: [{ rule: 'HR-03', request_id: '' }, { rule: 'none', request_id: '' }] });
    expect(r.error).toBe('bad_args');
    expect(r.text).toContain('exception HR-03 names no approved request');
    expect(r.text).not.toContain('exception none');
    expect(b.calls.gate).toBe(0);
  });
  it('a gate failure comes back and the worker goes on; a pass ends the task', async () => {
    const b = await bench();
    await b.run('write', FILE);
    b.plan.gate.push({ verdict: 'fail', text: 'done: fail in the gate. 1 try counted', faults: ['flt_1'], commit: null });
    const first = await b.run('done', NOTES);
    expect([first.ends, first.text, b.now().status, b.now().outcome]).toEqual([undefined, 'done: fail in the gate. 1 try counted', 'running', null]);
    expect((await b.run('write', { path: 'frontend/screens/SCR-006/b.ts', content: 'b\n' })).error).toBeUndefined();
    const second = await b.run('done', NOTES);
    expect([second.ends, b.now().status, b.now().outcome?.notes?.summary]).toEqual(['done', 'publishing', 'The order screen.']);
  });
  it('a check that fails or did not run is never sent to the gate', async () => {
    const b = await bench();
    await b.run('write', FILE);
    b.plan.checks.push({ verdict: 'fail', steps: [], text: 'check: fail' });
    expect((await b.run('done', NOTES)).ends).toBeUndefined();
    const not = { verdict: 'did-not-run' as const, steps: [], text: 'check: did-not-run' };
    b.plan.checks.push(not, not, not);
    expect((await b.run('done', NOTES)).error).toBe('harness');
    expect(b.calls.gate).toBe(0);
  });
  it('refuses a stub, and a screen with nothing written', async () => {
    const b = await bench();
    expect((await b.run('done', NOTES)).error).toBe('bad_args');
    await b.run('write', { ...FILE, content: 'STUB' });
    expect((await b.run('done', NOTES)).text).toContain('Still a stub');
    expect(b.calls.gate).toBe(0);
  });
  it('a test writer asked to judge a test may say it is right without writing', async () => {
    const role = { name: 'test-writer' as const, tools: ['done' as const] };
    for (const brief of [{ dispute: { items: [] } }, { answers: true }]) {
      const b = await bench({ role, task: { role: 'test-writer', brief } });
      const r = await b.run('done', { summary: 'The test stands: line L-4 says so.' });
      expect([r.ends, b.now().outcome?.say, b.calls.gate]).toEqual(['done', 'The test stands: line L-4 says so.', 0]);
    }
    // writing the tests of a screen for the first time, it must write
    const b = await bench({ role, task: { role: 'test-writer', brief: {} } });
    expect((await b.run('done', { summary: 'x' })).error).toBe('bad_args');
  });
  it('what the request service counted is not counted again: a dispute that was right is given back', async () => {
    const item = { kind: 'test_wrong', what: 'T-1', why: 'the book says 3', book_ref: 'SCR-006.t1' };
    const b = await bench({ deps: { requests: { make: async () => { b.set({ requests: b.now().requests + 1 }); return { status: 'answered', text: 'changed', revision: 2 }; } } } as never });
    for (const requests of [1, 2]) {
      expect((await b.run('request', { items: [item] })).error).toBeUndefined();
      expect(b.now()).toMatchObject({ requests, disputes: 0 });
    }
  });
  it('a reviewer must judge every question', async () => {
    const b = await bench({ role: { name: 'reviewer', tools: ['done'] }, task: { role: 'reviewer', brief: { questions: ['a', 'b'] } } });
    expect((await b.run('done', { summary: 's', verdicts: [{ question: '1', answer: 'ok' }] })).text).toContain('question 2');
    const r = await b.run('done', { summary: 's', verdicts: [{ question: 'Q1', answer: 'ok' }, { question: '2', answer: 'not_seen', note: 'no phone' }] });
    expect([r.ends, b.now().outcome?.notes?.questions]).toEqual(['done', ['question 2: did-not-run, no phone']]);
  });
});

describe('cannot, request, model_op', () => {
  it('cannot is sent back once when a request may solve it, then accepted', async () => {
    const b = await bench();
    const why = { reason: 'needs_shared_part', explanation: 'No stepper.', tried: 'Looked in the kit.' };
    expect((await b.run('cannot', why)).error).toBe('refused');
    expect((await b.run('cannot', why)).ends).toBe('cannot');
    expect((await b.run('cannot', { ...why, reason: 'impossible' })).error).toBe('bad_args');
  });
  it('a request waits, is counted once, and stops at the limit', async () => {
    const b = await bench();
    const items = [{ kind: 'component', what: 'stepper', why: 'none', detail: { name: 'Stepper' } }];
    expect((await b.run('request', { items: [{ kind: 'field', what: 'x', why: 'y' }] })).error).toBe('bad_args');
    const r = await b.run('request', { items });
    expect(r.text).toBe('request: answered, revision 14. Use Stepper.\nYour copy updates after this reply.');
    expect([b.now().requests, b.now().status, b.calls.statuses.includes('waiting')]).toEqual([1, 'running', true]);
    await b.run('request', { items });
    expect((await b.run('request', { items })).error).toBe('refused');
    expect(b.calls.requests).toBe(2);
  });
  it('model_op records what was applied, and nothing when refused', async () => {
    const b = await bench({ role: { name: 'art-director', tools: ['model_op'] } });
    expect((await b.run('model_op', { op: 'screen.add', why: 'x' })).error).toBe('refused');
    expect(b.now().model_ops).toEqual([]);
    expect((await b.run('model_op', { op: 'look.set', why: 'calmer', values: { corner: 8 } })).text).toContain('look.set applied');
    expect(b.now().model_ops).toEqual([{ op: 'look.set', why: 'calmer', corner: 8 }]);
  });
});
