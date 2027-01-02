import { normalizeContext } from '@earendil-works/pi-ai';
import type { Api, AssistantMessage, AssistantMessageEventStream, Message, Model, TranscriptContext } from '@earendil-works/pi-ai';
import { streamSimple as claudeStream } from '@earendil-works/pi-ai/api/anthropic-messages';
import { describe, expect, it } from 'vitest';
import type { CallIdentity, ModelPort } from '../../../src/contracts/index.ts';
import { FakeClock } from '../../../src/core/index.ts';
import { createModelPort, createPracticeModel } from '../../../src/models/index.ts';
import type { PracticeScript } from '../../../src/models/index.ts';
import { placeMarks } from '../../../src/models/cache-marks.ts';
import { Limiter } from '../../../src/models/limiter.ts';
import { costOf } from '../../../src/models/price.ts';
import { sortProblem } from '../../../src/models/sort.ts';
import { piModel } from '../../../src/models/vendors.ts';
import { fakeState, testConfig, until, who } from './helpers.ts';

const context = normalizeContext({ systemPrompt: 'app', messages: [{ role: 'user', content: 'hello', timestamp: 0 }] });
type Fn = (m: Model<Api>, c: TranscriptContext, o?: object) => AssistantMessageEventStream;
const call = (port: ModelPort, id: CallIdentity = who()): Promise<AssistantMessage> => {
  const s = port.streamFor(port.resolve(id.job), id);
  return (s.streamFn as Fn)(s.model as Model<Api>, context, {}).result();
};
const make = (script: PracticeScript, config = testConfig()) => {
  const clock = new FakeClock();
  const fake = fakeState();
  return { clock, ...fake, port: createModelPort({ config, state: fake.state, clock, env: {}, practice: createPracticeModel(script), random: () => 0.5 }) };
};

describe('prices (6.13)', () => {
  const { models } = testConfig();
  it('gives the worked example of the design to the micro-dollar', () => {
    expect(costOf(models['claude-sonnet-5-6']!, { input: 1840, cacheRead: 58200, cacheWrite: 3100, output: 2310 })).toBe(40350);
  });
  it('rounds up, prices the one-hour part, and multiplies the whole request above the step', () => {
    expect(costOf(models['claude-haiku-5-5']!, { input: 1, cacheRead: 0, cacheWrite: 0, output: 0 })).toBe(1);
    expect(costOf(models['claude-opus-5-6']!, { input: 0, cacheRead: 0, cacheWrite: 1000, cacheWrite1h: 400, output: 0 })).toBe(600 * 5 + 400 * 8);
    expect(costOf(models['gpt-6.1-sol']!, { input: 300_000, cacheRead: 0, cacheWrite: 0, output: 1000 })).toBe(300_000 * 4 + 1000 * 15);
  });
});

describe('sorting vendor errors by code (6.12)', () => {
  it.each([
    ['429 {"error":{"code":"insufficient_quota"}}', 'billing'],
    ['429 {"error":{"type":"rate_limit_error","message":"slow"}}', 'try_again'],
    ['429 enforced_spend_limit_reached', 'billing'],
    ['529 {"error":{"type":"overloaded_error"}}', 'try_again'],
    ['429 this is a ramp limit', 'ramp'],
    ['401 authentication_error', 'key'],
    ['400 prompt is too long: 213462 tokens > 200000 maximum', 'too_long'],
    ['The model refused to complete the request', 'refused'],
    ['Connection error. (ECONNRESET)', 'offline'],
    ['400 invalid_request_error: unknown field', 'bad_request'],
    ['Anthropic stream ended before message_stop', 'try_again'],
  ])('%s is %s', (errorMessage, problem) => {
    expect(sortProblem({ stopReason: 'error', errorMessage })).toBe(problem);
  });
});

describe('the limiter (4.8)', () => {
  it('halves once for a burst of 12 refusals and grows by one after a calm time', async () => {
    const clock = new FakeClock();
    const limiter = new Limiter({ clock, max: 12, calmMs: 120_000, ageMs: 600_000 });
    const tickets = await Promise.all(Array.from({ length: 12 }, () => limiter.acquire({ priority: 1, room: () => true })));
    await clock.advance(1000);
    for (const t of tickets) {
      limiter.rateError(t.sentAt, 5000);
      t.release();
    }
    expect(limiter.size).toBe(6);
    expect(limiter.admits()).toBe(false); // blocked until the time the server named
    await clock.advance(120_000);
    expect(limiter.size).toBe(7);
  });
  it('serves the lower number first and lets an old waiter rise', async () => {
    const clock = new FakeClock();
    const limiter = new Limiter({ clock, max: 1, calmMs: 120_000, ageMs: 1000 });
    const first = await limiter.acquire({ priority: 0, room: () => true });
    const order: string[] = [];
    void limiter.acquire({ priority: 5, room: () => true }).then((t) => (order.push('old'), t.release()));
    await clock.advance(6000);
    void limiter.acquire({ priority: 1, room: () => true }).then((t) => (order.push('new'), t.release()));
    first.release();
    await clock.advance(1);
    expect(order).toEqual(['old', 'new']);
  });
});

describe('the port in practice mode', () => {
  it('writes one ledger line for every attempt, failed ones too, and the sum is exact', async () => {
    let n = 0;
    const t = make(() => ((n += 1) === 1 ? { error: { cut: true } } : { text: 'hi' }));
    expect((await until(t.clock, call(t.port))).stopReason).toBe('error');
    expect((await until(t.clock, call(t.port))).stopReason).toBe('stop');
    expect(t.lines.map((l) => l.ok)).toEqual([false, true]);
    expect(t.lines[0]!.cost_micro_usd).toBeGreaterThan(0); // a cut stream is still billed
    const record = testConfig().models['claude-sonnet-5-6']!;
    expect(t.state.ledger.spent()).toBe(t.lines.reduce((s, l) => s + costOf(record, { input: l.input, output: l.output, cacheRead: l.cache_read, cacheWrite: l.cache_write }), 0));
  });
  it('passes the wait the server asked for to the retry layer', async () => {
    const t = make(() => ({ error: { status: 429, code: 'rate_limit_error', retryAfterS: 30 } }));
    const reply = await until(t.clock, call(t.port));
    expect(t.port.waitBeforeRetry(t.port.sort(reply), 1, reply.errorMessage)).toBe(30_000);
    expect(t.port.waitBeforeRetry('try_again', 1, '[retry after 700000 ms]')).toBeNull();
    expect(t.port.waitBeforeRetry('try_again', 6)).toBeNull();
  });
  it('aborts a request without a first event', async () => {
    const t = make(() => ({ text: 'late', delayMs: 10_000_000 }));
    const reply = await until(t.clock, call(t.port));
    expect(reply.errorMessage).toMatch(/^error silent/);
    expect(t.port.sort(reply)).toBe('try_again');
  });
  it('opens after five server errors in a row: the callers wait together, one probe closes it, a long outage ends it', async () => {
    let down = true;
    const t = make(() => (down ? { error: { status: 503 } } : { text: 'hi' }));
    for (let i = 0; i < 5; i += 1) await until(t.clock, call(t.port));
    const sent = t.lines.length;
    const three = Promise.all([call(t.port), call(t.port), call(t.port)]);
    await t.clock.advance(1000);
    expect(t.lines.length).toBe(sent); // nobody asks while it is open
    down = false;
    expect((await until(t.clock, three)).map((r) => r.stopReason)).toEqual(['stop', 'stop', 'stop']);
    down = true;
    let last = '';
    for (let i = 0; i < 40 && !last.startsWith('error busy'); i += 1) last = (await until(t.clock, call(t.port))).errorMessage ?? '';
    expect(last).toMatch(/^error busy/);
    expect(t.port.waitBeforeRetry(t.port.sort({ stopReason: 'error', errorMessage: last }), 1, last)).toBeNull();
  });
  it('ask: waits and asks again, and says what all attempts cost', async () => {
    let n = 0;
    const t = make(() => ((n += 1) === 1 ? { error: { cut: true } } : { text: 'same' }));
    const { job: _job, ...rest } = who({ job: 'test-compare', task: null });
    const answer = await until(t.clock, t.port.ask('test-compare', rest, { system: 'S', user: 'U' }));
    expect(answer.text).toBe('same');
    expect(t.lines).toHaveLength(2);
    expect(answer.cost_micro_usd).toBe(t.state.ledger.spent());
  });
  it('ask, with one vendor only: a busy model hands the question to its sister, an empty account does not', async () => {
    const meta = () => testConfig((c) => Object.assign(c.settings.jobs['test-compare'], { model: 'muse-ember-1.1', backup: 'muse-spark-1.3' }));
    const { job: _job, ...rest } = who({ task: null });
    let n = 0;
    const busy = make(() => ((n += 1) <= 6 ? { error: { status: 429, code: 'rate_limit_error', retryAfterS: 60 } } : { text: 'same' }), meta());
    expect((await until(busy.clock, busy.port.ask('test-compare', rest, { system: 'S', user: 'U' }))).text).toBe('same');
    expect(busy.lines.at(-1)!.model).toBe('muse-spark-1.3');
    const empty = make(() => ({ error: { status: 402 } }), meta());
    await expect(until(empty.clock, empty.port.ask('test-compare', rest, { system: 'S', user: 'U' }))).rejects.toMatchObject({ code: 'model' });
    expect(empty.lines).toHaveLength(1);
  });
  it('warns once when 80 percent of the budget is spent', async () => {
    const t = make(() => ({ text: 'hi', usage: { input: 100_000, output: 10 } }), testConfig((c) => (c.settings.budget.build = 1_000_000)));
    const events: string[] = [];
    t.state.emit = (type) => void events.push(type);
    for (let i = 0; i < 3; i += 1) await until(t.clock, call(t.port));
    expect(events).toEqual([]);
    await until(t.clock, call(t.port));
    expect(t.state.ledger.spent()).toBeGreaterThan(800_000);
    await until(t.clock, call(t.port));
    expect(events).toEqual(['budget.warning']);
  });
  it('sends nothing when the money left does not hold the worst case', async () => {
    const t = make(() => ({ text: 'hi' }), testConfig((c) => (c.settings.budget.build = 1000)));
    const reply = await until(t.clock, call(t.port));
    expect(reply.errorMessage).toMatch(/^error budget/);
    expect(t.port.sort(reply)).toBe('budget');
    const { job: _job, ...rest } = who({ task: null });
    await expect(until(t.clock, t.port.ask('test-compare', rest, { system: 'S', user: 'U' }))).rejects.toMatchObject({ code: 'budget' });
    expect(t.lines).toEqual([]);
  });
  it('applies the level floor and shares the session ID only where the ID is the cache key', () => {
    const t = make(() => ({ text: '' }), testConfig((c) => (c.settings.jobs.fixer.level = 'low')));
    expect(t.port.resolve('fixer').level).toBe('medium');
    expect(t.port.streamFor(t.port.resolve('screen'), who()).sessionId).toBe('cnv_1');
    expect(t.port.streamFor(t.port.resolve('reviewer'), who()).sessionId).toBe('bld_1');
  });
  it('probes honestly: without live mode nothing passed but the records', async () => {
    const items = await make(() => ({})).port.probe(['screen']);
    expect(items.map((i) => [i.id, i.verdict])).toEqual([['R1', 'pass'], ['R2', 'did-not-run']]);
  });
  it('a start that asks twice gets the first answer again: the command asks, then phase 0', async () => {
    const { port } = make(() => ({}));
    expect(await port.probe(['screen', 'rules'])).toBe(await port.probe(['rules', 'screen']));
  });
});

describe('cache marks on the real Claude payload (6.2, 6.5)', () => {
  it('puts four marks: app block, role text, group and last message; none on the tools', async () => {
    const config = testConfig();
    const record = config.models['claude-sonnet-5-6']!;
    const messages: Message[] = [
      { role: 'system', content: [{ type: 'text', text: 'APP' }, { type: 'text', text: 'ROLE' }], timestamp: 0, toolsAdded: [{ name: 'read', description: 'd', parameters: { type: 'object', properties: {} } }] },
      { role: 'user', content: 'GROUP', timestamp: 0 }, { role: 'user', content: 'TASK', timestamp: 0 },
    ].map((m) => (typeof m.content === 'string' ? { ...m, content: [{ type: 'text', text: m.content }] } : m)) as Message[];
    let body: { system: { text: string; cache_control?: object }[]; messages: { role: string; content: { cache_control?: object }[] }[]; tools: object[]; thread?: unknown } | null = null;
    await claudeStream(piModel(record) as never, normalizeContext({ messages }), {
      apiKey: 'practice', reasoning: 'medium', cacheRetention: 'short', sessionId: 'cnv_1', disableContinuation: true, maxRetries: 0,
      onPayload: (p) => {
        body = placeMarks(p, record, messages, config.settings.cache) as never;
        throw new Error('stop before the network');
      },
    }).result();
    const sent = body!;
    expect(sent.system.map((s) => [s.text, s.cache_control])).toEqual([['APP', { type: 'ephemeral', ttl: '1h' }], ['ROLE', { type: 'ephemeral', ttl: '1h' }]]);
    expect(sent.messages[0]!.content.at(-1)!.cache_control).toEqual({ type: 'ephemeral', ttl: '1h' });
    expect(sent.messages[1]!.content.at(-1)!.cache_control).toEqual({ type: 'ephemeral' });
    expect(JSON.stringify(sent).match(/cache_control/g)).toHaveLength(4);
    expect(sent.thread).toBeUndefined();
  });
});
