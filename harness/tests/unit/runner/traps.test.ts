/** The traps of Pi and of models: loops without an end, budgets, a stop inside a tool, broken answers. */
import { describe, expect, it } from 'vitest';
import type { HarnessConfig, ModelPort, TaskRecord, ToolDefinition, ToolResult, WorkerHandle, WorkerSpec } from '../../../src/contracts/index.ts';
import { FakeClock, HarnessError } from '../../../src/core/index.ts';
import { createModelPort, createPracticeModel } from '../../../src/models/index.ts';
import type { PracticeReply, PracticeRequest } from '../../../src/models/index.ts';
import { createRunner } from '../../../src/runner/index.ts';
import { fakeState, testConfig, until } from '../models/helpers.ts';

type Run = (input: Record<string, unknown>, signal: AbortSignal) => ToolResult | Promise<ToolResult>;
const say = (name: string, args: Record<string, unknown> = {}): PracticeReply => ({ toolCalls: [{ name, arguments: args }] });
const tool = (name: string, run: Run, more: Partial<ToolDefinition> = {}): ToolDefinition => ({
  name: name as never, description: name, parameters: { type: 'object', properties: {} }, mode: 'sequential', timeoutMs: 60_000,
  run: async (input, { signal }) => run(input, signal), ...more,
});
const DONE = tool('done', () => ({ text: 'pass', ends: 'done' }));

/** Lets everything that can happen now happen, with hardly any time passing. */
async function settle(clock: FakeClock): Promise<void> {
  for (let i = 0; i < 30; i += 1) await clock.advance(1);
}

function world(script: (r: PracticeRequest, n: number) => PracticeReply, change?: (c: HarnessConfig) => void) {
  const clock = new FakeClock();
  const fake = fakeState();
  const config = testConfig(change);
  const asked: PracticeRequest[] = [];
  const practice = createPracticeModel((r) => {
    asked.push(structuredClone(r));
    return script(r, asked.length);
  });
  const port: ModelPort = createModelPort({ config, state: fake.state, clock, env: {}, practice, random: () => 0.5 });
  const runner = createRunner({ config, state: fake.state, clock, modelPort: port });
  const start = (tools: ToolDefinition[], o: { id?: string; limits?: Partial<WorkerSpec['limits']>; spec?: Partial<WorkerSpec> } = {}): WorkerHandle => {
    const id = o.id ?? '1';
    const task = { id: `tsk_${id}`, build: 'bld_1', phase: '4', role: 'screen', group: 'G1', priority: 2, tries: {}, done_failures: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 } } as unknown as TaskRecord;
    fake.tasks.push(task);
    return runner.run({
      task, job: 'screen', backup: false, conversation: `cnv_${id}`, tools, context: { system: ['APP'], group: 'GROUP', task: `TASK ${id}`, hash: 'h', tokens: 10, pictures: [] },
      limits: { turns: 200, cost_micro_usd: 2_000_000, minutes: 30, ...o.limits }, notes: async () => [], onUse: async () => undefined, ...o.spec,
    });
  };
  return { clock, port, asked, start, ...fake };
}

describe('loops without an end', () => {
  it('no progress: a reminder after 4 turns without a first file and after 8, stalled after 16', async () => {
    const w = world((_r, n) => say('read', { n }));
    const result = await until(w.clock, w.start([tool('read', (i) => ({ text: `row ${String(i['n'])}` })), DONE]).result);
    expect(result).toMatchObject({ kind: 'stalled', used: { turns: 16 } });
    expect(JSON.stringify(w.asked[4]!.messages.at(-1))).toContain('nothing written yet');
    expect(JSON.stringify(w.asked[8]!.messages.at(-1))).toContain('Eight turns without a changed file');
  });
  it('the same error with other arguments each time', async () => {
    const w = world((_r, n) => say('edit', { n }));
    const result = await until(w.clock, w.start([tool('edit', () => ({ text: 'error no_match: not found', error: 'no_match' })), DONE]).result);
    expect(result).toMatchObject({ kind: 'stalled', used: { turns: 5 } });
  });
  it('two calls taking turns', async () => {
    const w = world((_r, n) => say(n % 2 ? 'read' : 'grep'));
    const result = await until(w.clock, w.start([tool('read', () => ({ text: 'a' })), tool('grep', () => ({ text: 'b' })), DONE]).result);
    expect(result).toMatchObject({ kind: 'stalled', used: { turns: 9 } });
  });
  it('a check after each edit is a new call, not a loop', async () => {
    const w = world((_r, n) => (n > 20 ? say('done') : n % 2 ? say('write', { n }) : say('check')));
    expect((await until(w.clock, w.start([tool('write', () => ({ text: 'written' })), tool('check', () => ({ text: 'fail: TS1' })), DONE]).result)).kind).toBe('done');
  });
  it('a tool that is not in the list, again and again', async () => {
    const w = world(() => say('bash', { cmd: 'ls' }));
    expect((await until(w.clock, w.start([DONE]).result)).kind).toBe('stalled');
    expect(JSON.stringify(w.asked[1]!.messages)).toContain('this role has no bash. Use one of: done');
  });
});

describe('a task that is over', () => {
  it('ends the conversation after the turn in which the gate blocked it: no more model calls are paid', async () => {
    const w = world((_r, n) => say(n === 2 ? 'done' : 'write', { n }));
    const blocked = tool('done', () => {
      w.tasks[0]!.status = 'blocked';
      return { text: 'done: did-not-run in the gate.', error: 'harness' };
    });
    const result = await until(w.clock, w.start([tool('write', (i) => ({ text: `w${String(i['n'])}` })), blocked]).result);
    expect(result).toMatchObject({ kind: 'cancelled', why: 'The task is blocked, so its conversation ends.', used: { turns: 2 } });
    expect(w.asked).toHaveLength(2);
  });
});

describe('budgets', () => {
  it('a build budget that is used up is provider with its reason, and no backup is tried', async () => {
    const w = world((_r, n) => ({ ...say('write', { n }), usage: { input: 100_000, output: 1000 } }), (c) => (c.settings.budget.build = 700_000));
    const result = await until(w.clock, w.start([tool('write', (i) => ({ text: `w${String(i['n'])}` })), DONE]).result);
    expect(result).toMatchObject({ kind: 'provider', problem: 'budget' });
    expect(result.why).toMatch(/^error budget/);
    expect(new Set(w.lines.map((l) => l.vendor))).toEqual(new Set(['anthropic']));
    expect(w.state.ledger.spent()).toBeLessThanOrEqual(700_000);
  });
  it('workers side by side never spend more than the build has', async () => {
    const w = world((_r, n) => ({ ...say('write', { n }), usage: { input: 20_000, output: 15_000 }, delayMs: 5000 }), (c) => (c.settings.budget.build = 1_000_000));
    const tools = [tool('write', (i) => ({ text: `w${String(i['n'])}` })), DONE];
    const all = await until(w.clock, Promise.all(['1', '2', '3', '4', '5'].map((id) => w.start(tools, { id }).result)));
    expect(new Set(all.map((r) => r.kind))).toEqual(new Set(['provider']));
    expect(w.state.ledger.spent()).toBeLessThanOrEqual(1_000_000);
    expect(w.state.ledger.spent()).toBeGreaterThan(700_000); // money held for calls in flight is given back
  });
});

describe('a burst of refusals through the whole pipeline', () => {
  it('12 workers get 429 together: all of them finish, and the cap was halved once', async () => {
    let refused = 0;
    const w = world(() => (refused < 12 ? ((refused += 1), { error: { status: 429, code: 'rate_limit_error', retryAfterS: 20 }, delayMs: 500 }) : { ...say('done'), delayMs: 500 }), (c) => (c.settings.workers.max = 12));
    const running = Array.from({ length: 12 }, (_x, i) => w.start([DONE], { id: String(i) }).result);
    const all = await until(w.clock, Promise.all(running), 250);
    expect(all.every((r) => r.kind === 'done')).toBe(true);
    const at = w.lines.filter((l) => l.ok).map((l) => l.ts);
    expect(at.filter((t) => t === at[0])).toHaveLength(6); // six at a time after the halving, not one
    expect(w.lines).toHaveLength(24);
  });
});

describe('a stop in the middle of a tool', () => {
  it('the tool gets the signal, its promise is waited for, and nothing runs after it', async () => {
    let state = 'never ran';
    const w = world((_r, n) => (n === 1 ? { toolCalls: [{ name: 'write', arguments: {} }, { name: 'after', arguments: {} }] } : say('done')));
    const slow: Run = (_i, signal) => new Promise((resolve) => {
      state = 'running';
      signal.addEventListener('abort', () => void w.clock.sleep(2000).then(() => {
        state = 'ended cleanly';
        resolve({ text: 'stopped' });
      }));
    });
    let after = false;
    const handle = w.start([tool('write', slow), tool('after', () => ((after = true), { text: '' })), DONE]);
    await settle(w.clock);
    expect(state).toBe('running');
    const stopped = handle.stop();
    const result = await until(w.clock, handle.result);
    await stopped;
    expect(result.kind).toBe('cancelled');
    expect(state).toBe('ended cleanly'); // only now may the copy be deleted
    expect([after, w.asked.length]).toEqual([false, 1]);
  });
  it('stop while a request streams, and while waiting to try again', async () => {
    const w = world(() => ({ ...say('done'), delayMs: 60_000 }));
    const one = w.start([DONE]);
    await settle(w.clock);
    expect(w.asked).toHaveLength(1);
    void one.stop();
    expect((await until(w.clock, one.result)).kind).toBe('cancelled');
    const v = world(() => ({ error: { status: 529 } }));
    const two = v.start([DONE]);
    for (let i = 0; i < 20 && !v.lines.length; i += 1) await v.clock.advance(1);
    void two.stop();
    expect((await until(v.clock, two.result)).kind).toBe('cancelled');
    expect(v.asked).toHaveLength(1);
  });
});

it('a pause ends the wait before the next attempt at once', async () => {
  const w = world(() => ({ error: { status: 429, code: 'rate_limit_error', retryAfterS: 500 } }));
  const handle = w.start([DONE]);
  for (let i = 0; i < 40 && !w.lines.length; i += 1) await w.clock.advance(1);
  await settle(w.clock);
  handle.pause();
  await settle(w.clock);
  expect((await until(w.clock, handle.result, 1, 100)).kind).toBe('paused'); // 0.1 s, not 500 s
  expect(w.asked).toHaveLength(1);
});

describe('broken answers', () => {
  it('a stream cut inside a reply: no call of it runs, and the retry does not show it', async () => {
    const w = world((_r, n) => (n === 1 ? { ...say('write'), error: { cut: true } } : say('done')));
    let ran = 0;
    expect((await until(w.clock, w.start([tool('write', () => ((ran += 1), { text: '' })), DONE]).result)).kind).toBe('done');
    expect(ran).toBe(0);
    expect(JSON.stringify(w.asked[1]!.messages)).not.toContain('I will now');
    expect(JSON.stringify([...w.rows.values()])).not.toContain('I will now');
  });
  it('an empty reply gets "continue"; a call written as plain text gets the nudge', async () => {
    const w = world((_r, n) => (n === 1 ? {} : n === 2 ? { text: '<tool>done</tool>' } : say('done')));
    expect((await until(w.clock, w.start([DONE]).result)).kind).toBe('done');
    expect(JSON.stringify(w.asked[1]!.messages.at(-1))).toContain('Your reply was empty');
    expect(JSON.stringify(w.asked[2]!.messages.at(-1))).toContain('through the tool interface');
  });
  it('a tool that throws, and one that returns 200,000 characters, both become a readable result', async () => {
    const w = world((_r, n) => (n === 1 ? say('write') : n === 2 ? say('read') : say('done')));
    const tools = [tool('write', () => { throw new HarnessError('outside_lease', 'That file is not yours.'); }), tool('read', () => ({ text: 'x'.repeat(200_000) })), DONE];
    expect((await until(w.clock, w.start(tools).result)).kind).toBe('done');
    expect(JSON.stringify(w.asked[1]!.messages.at(-1))).toContain('error outside_lease: That file is not yours.');
    expect(JSON.stringify(w.asked[2]!.messages.at(-1)).length).toBeLessThan(61_000);
  });
  it('a tool repairs a small slip before the names of the arguments are judged', async () => {
    const w = world((_r, n) => (n === 1 ? say('edit', { oldText: 'a' }) : say('done')));
    const got: unknown[] = [];
    const repairing = {
      ...tool('edit', (i) => { got.push(i); return { text: 'changed' }; }, { parameters: { type: 'object', properties: { edits: { type: 'array' } }, required: ['edits'] } }),
      prepareArguments: (args: unknown) => ({ edits: [args] }),
    };
    expect((await until(w.clock, w.start([repairing, DONE]).result)).kind).toBe('done');
    expect(got).toEqual([{ edits: [{ oldText: 'a' }] }]);
  });
  it('a hook of the spec that throws ends as harness_fault, never as a hang', async () => {
    const w = world((_r, n) => say('write', { n }));
    const handle = w.start([tool('write', () => ({ text: 'ok' })), DONE], { spec: { notes: async () => { throw new Error('git broke: network timeout'); } } });
    expect(await until(w.clock, handle.result)).toMatchObject({ kind: 'harness_fault', why: expect.stringContaining('git broke') as string });
    expect(w.asked).toHaveLength(1); // the words "network timeout" must not make it look like a failed reply
  });
});
