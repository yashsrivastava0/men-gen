import { describe, expect, it } from 'vitest';
import type { HarnessConfig, ModelPort, TaskRecord, ToolDefinition, ToolResult, WorkerHandle, WorkerSpec } from '../../../src/contracts/index.ts';
import { FakeClock } from '../../../src/core/index.ts';
import { createModelPort, createPracticeModel, defaultPractice } from '../../../src/models/index.ts';
import type { PracticeReply, PracticeRequest, PracticeScript } from '../../../src/models/index.ts';
import { createRunner } from '../../../src/runner/index.ts';
import { fakeState, testConfig, until } from '../models/helpers.ts';

const say = (name: string, args: Record<string, unknown> = {}): PracticeReply => ({ toolCalls: [{ name, arguments: args }] });
const tool = (name: string, run: (input: Record<string, unknown>, signal: AbortSignal) => ToolResult | Promise<ToolResult>, more: Partial<ToolDefinition> = {}): ToolDefinition => ({
  name: name as never, description: name, parameters: { type: 'object', properties: {} }, mode: name === 'read' ? 'parallel' : 'sequential', timeoutMs: 5000,
  run: async (input, { signal }) => run(input, signal), ...more,
});

interface Setup { clock: FakeClock; handle: WorkerHandle; fake: ReturnType<typeof fakeState>; asked: PracticeRequest[]; ran: string[]; port: ModelPort; again(change: Partial<WorkerSpec>): WorkerHandle }
function start(script: (r: PracticeRequest, n: number) => PracticeReply, o: { tools?: ToolDefinition[]; limits?: Partial<WorkerSpec['limits']>; notes?: () => Promise<string[]>; config?: (c: HarnessConfig) => void; spec?: Partial<WorkerSpec>; engine?: PracticeScript } = {}): Setup {
  const clock = new FakeClock();
  const fake = fakeState();
  const config = testConfig(o.config);
  const asked: PracticeRequest[] = [];
  const ran: string[] = [];
  const practice = createPracticeModel((r) => {
    asked.push(structuredClone(r));
    return o.engine ? o.engine(r) : script(r, asked.length);
  });
  const modelPort = createModelPort({ config, state: fake.state, clock, env: {}, practice, random: () => 0.5 });
  const task = { id: 'tsk_1', build: 'bld_1', phase: '4', role: 'screen', group: 'G1', priority: 2, tries: {}, done_failures: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 } } as unknown as TaskRecord;
  fake.tasks.push(task);
  const base: ToolDefinition[] = [
    tool('read', () => ({ text: 'file' })),
    tool('write', (i) => ({ text: `written ${String(i['path'])}` })),
    tool('done', () => ({ text: 'pass', ends: 'done' })),
    tool('cannot', () => ({ text: 'accepted', ends: 'cannot' })),
  ];
  const tools = [...base.filter((b) => !o.tools?.some((t) => t.name === b.name)), ...(o.tools ?? [])].map((t) => ({ ...t, run: async (i: Record<string, unknown>, c: Parameters<ToolDefinition['run']>[1]) => (ran.push(t.name), t.run(i, c)) }));
  const runner = createRunner({ config, state: fake.state, clock, modelPort });
  const spec: WorkerSpec = {
    task, job: 'screen', backup: false, conversation: 'cnv_1', tools,
    context: { system: ['APP', 'ROLE'], group: 'GROUP', task: 'TASK', hash: 'h', tokens: 10, pictures: [] },
    limits: { turns: 40, cost_micro_usd: 2_000_000, minutes: 30, ...o.limits }, notes: o.notes ?? (async () => []), onUse: async () => undefined, ...o.spec,
  };
  return { clock, fake, asked, ran, port: modelPort, handle: runner.run(spec), again: (change) => runner.run({ ...spec, ...change }) };
}
const end = (s: Setup) => until(s.clock, s.handle.result);

describe('how a conversation ends (5.1)', () => {
  it('done: the blocks go in order and their bytes never change; history only grows', async () => {
    const s = start((_r, n) => (n < 4 ? say('write', { path: `f${n}` }) : say('done')));
    const result = await end(s);
    expect(result).toMatchObject({ kind: 'done', used: { turns: 4 } });
    expect(s.asked[0]!.messages.slice(0, 3).map((m) => (m.role === 'user' || m.role === 'system') && JSON.stringify(m.content))).toEqual(
      ['[{"type":"text","text":"APP"},{"type":"text","text":"ROLE"}]', '[{"type":"text","text":"GROUP"}]', '[{"type":"text","text":"TASK"}]']);
    for (let i = 1; i < s.asked.length; i += 1) {
      const before = s.asked[i - 1]!.messages;
      expect(JSON.stringify(s.asked[i]!.messages.slice(0, before.length))).toBe(JSON.stringify(before));
    }
    expect(result.used.cost_micro_usd).toBe(s.fake.lines.reduce((sum, l) => sum + l.cost_micro_usd, 0));
  });
  it('cannot: only when it was accepted', async () => {
    let n = 0;
    const s = start(() => say('cannot'), { tools: [tool('cannot', () => ((n += 1) === 1 ? { text: 'error refused: ask first', error: 'refused' } : { text: 'ok', ends: 'cannot' }))] });
    expect((await end(s)).kind).toBe('cannot');
    expect(n).toBe(2);
  });
  it('a call after done in the same reply does not run and is told so, even when done failed', async () => {
    let n = 0;
    const s = start((_r, i) => (i === 1 ? { toolCalls: [{ name: 'done', arguments: {} }, { name: 'write', arguments: { path: 'late' } }] } : say('done')),
      { tools: [tool('done', () => ((n += 1) === 1 ? { text: 'T-03 fails' } : { text: 'pass', ends: 'done' }))] });
    expect((await end(s)).kind).toBe('done');
    expect(s.ran).toEqual(['done', 'done']);
    expect(JSON.stringify(s.asked[1]!.messages)).toContain('error not_run: done or cannot ends the task');
  });
  it('stalled: no tool call after two reminders', async () => {
    const s = start(() => ({ text: 'I am thinking.' }));
    expect((await end(s)).kind).toBe('stalled');
    expect(s.asked).toHaveLength(3);
  });
  it('a worker that only now and then answers without a tool goes on', async () => {
    let n = 0;
    const s = start((_r, i) => (i === 9 ? say('done') : i % 2 ? { text: 'I am thinking.' } : say('write', { path: `f${i}` })),
      { tools: [tool('write', () => ({ text: `written ${(n += 1)}` })), tool('done', () => ({ text: 'pass', ends: 'done' }))] });
    expect((await end(s)).kind).toBe('done');
  });
  it('stalled: two replies in a row cut at the length limit; none of their calls ran', async () => {
    const s = start(() => ({ ...say('write', { path: 'a' }), stopReason: 'length' }));
    expect((await end(s)).kind).toBe('stalled');
    expect(s.ran).toEqual([]);
    expect(s.asked).toHaveLength(2);
  });
  it('stalled: the same call with the same answer, after one warning', async () => {
    const s = start(() => say('read'));
    expect((await end(s)).kind).toBe('stalled');
    expect(s.asked).toHaveLength(5);
    expect(JSON.stringify(s.asked[3]!.messages)).toContain('same arguments');
  });
  it('capped: turns, and money', async () => {
    expect(await end(start((_r, n) => say('write', { path: `f${n}` }), { limits: { turns: 5 } }))).toMatchObject({ kind: 'capped', used: { turns: 5 } });
    expect((await end(start((_r, n) => say('write', { path: `f${n}` }), { limits: { cost_micro_usd: 10 } }))).kind).toBe('capped');
  });
  it('handover: the room left is under the reserve', async () => {
    const s = start(() => ({ ...say('write', { path: 'a' }), usage: { input: 150_000, output: 100 } }));
    expect((await end(s)).kind).toBe('handover');
  });
  it('near the price step old tool results are cut from what is sent, and it goes on (C3, C4)', async () => {
    const long = `frontend/kit/Card.tsx  lines 1-900 of 900\n${'const x = 1; // a long line of a kit file\n'.repeat(600)}`;
    const calls = [say('read', { path: 'a' }), say('read', { path: 'b' }), say('write', { path: 'c' }), say('write', { path: 'd' }), say('done')];
    const usage = [10_000, 20_000, 30_000, 84_000, 50_000];
    const s = start((_r, n) => ({ ...calls[n - 1]!, usage: { input: usage[n - 1]!, output: 100 } }), { tools: [tool('read', () => ({ text: long }))], config: (c) => (c.settings.jobs.screen.model = 'claude-haiku-5-5') });
    expect((await end(s)).kind).toBe('done');
    const sent = JSON.stringify(s.asked[4]!.messages);
    expect(sent).toContain('cut to save room');
    expect(sent.length).toBeLessThan(JSON.stringify(s.asked[3]!.messages).length - 40_000);
    expect(JSON.stringify(await s.fake.state.transcript('cnv_1').read())).not.toContain('cut to save room'); // the record stays whole
  });
  it('a heap of old tool results goes long before the room is short, in one step that then stays', async () => {
    const long = `frontend/kit/Card.tsx  lines 1-3000 of 3000\n${'const x = 1; // a long line of a kit file\n'.repeat(3000)}`;
    const calls = [say('read', { path: 'a' }), say('write', { path: 'c' }), say('write', { path: 'd' }), say('read', { path: 'e' }), say('write', { path: 'f' }), say('done')];
    const usage = [5_000, 40_000, 41_000, 42_000, 43_000, 44_000];
    const s = start((_r, n) => ({ ...calls[n - 1]!, usage: { input: usage[n - 1]!, output: 100 } }), { tools: [tool('read', (i) => ({ text: i['path'] === 'a' ? long : 'short' }))] });
    expect((await end(s)).kind).toBe('done');
    const sent = s.asked.map((r) => JSON.stringify(r.messages));
    expect(sent.map((t) => t.includes('cut to save room'))).toEqual([false, false, false, true, true, true]);
    expect(sent[4]!.startsWith(sent[3]!.slice(0, -1))).toBe(true); // what was sent once is sent the same again, so it is read from the cache
  });
  it('keeps one line for each read and search, for the next conversation', async () => {
    const answers: Record<string, string> = { read: 'frontend/kit/Card.tsx  lines 1-20 of 20\nbody', grep: 'runtime/a.ts:3: useCall\nruntime/a.ts:9: useCall', glob: 'a.tsx\nb.tsx' };
    const tools = [...Object.entries(answers).map(([name, text]) => tool(name, () => ({ text }))), tool('done', () => ({ text: 'done', ends: 'done' }))];
    const calls = [say('read', { path: 'frontend/kit/Card.tsx' }), say('grep', { pattern: 'useCall' }), say('glob', { pattern: '*.tsx' }), say('done')];
    const result = await end(start((_r, n) => calls[n - 1]!, { tools }));
    expect(result.looked).toEqual(['frontend/kit/Card.tsx lines 1-20 of 20', 'grep "useCall": runtime/a.ts', 'glob *.tsx: 2 found']);
    expect(result.lastResults.join('\n')).not.toContain('lines 1-20');
  });
  it('tries_used: a fault failed done twice', async () => {
    const s = start(() => say('done'), { tools: [tool('done', () => {
      const t = s.fake.tasks[0]!;
      t.tries = { flt_1: (t.tries['flt_1'] ?? 0) + 1 };
      return { text: `failed ${t.tries['flt_1']}` };
    })] });
    expect((await end(s)).kind).toBe('tries_used');
    expect(s.asked).toHaveLength(2);
  });
  it('paused after the turn; cancelled by stop, even while a tool hangs', async () => {
    const s = start((_r, n) => (n === 2 ? (s.handle.pause(), say('write', { path: 'b' })) : say('write', { path: `a${n}` })));
    expect((await end(s)).kind).toBe('paused');
    expect(s.asked).toHaveLength(2);
    const t = start(() => say('write', { path: 'x' }), { tools: [tool('write', () => new Promise(() => undefined), { timeoutMs: null })] });
    for (let i = 0; i < 30; i += 1) await t.clock.advance(1);
    expect(t.ran).toEqual(['write']);
    void t.handle.stop();
    expect((await end(t)).kind).toBe('cancelled');
  });
});

describe('failed replies (6.12)', () => {
  it('waits, tries again, leaves the failed reply out, and pays each attempt once', async () => {
    const s = start((_r, n) => (n <= 2 ? { error: { status: 529, code: 'overloaded_error' } } : say('done')));
    expect((await end(s)).kind).toBe('done');
    expect(s.asked[2]!.messages).toEqual(s.asked[0]!.messages);
    expect(s.fake.lines.map((l) => [l.ok, l.cost_micro_usd > 0])).toEqual([[false, false], [false, false], [true, true]]);
  });
  it('a key error before any answer moves to the other vendor; the backup failing too is provider', async () => {
    const s = start((_r, n) => (n === 1 ? { error: { status: 401, code: 'authentication_error' } } : say('done')));
    expect((await end(s)).kind).toBe('done');
    expect(s.fake.lines.map((l) => l.vendor)).toEqual(['anthropic', 'openai']);
    expect(await end(start(() => ({ error: { status: 401, code: 'authentication_error' } })))).toMatchObject({ kind: 'provider', problem: 'key' });
  });
  it('after answers were given it ends as handover, and the next conversation uses the backup', async () => {
    const s = start((_r, n) => (n === 1 ? say('write', { path: 'a' }) : n === 2 ? { error: { status: 402, message: 'credit balance is too low' } } : say('done')));
    expect(await end(s)).toMatchObject({ kind: 'handover', problem: 'billing' });
    expect((await until(s.clock, s.again({ conversation: 'cnv_2' }).result)).kind).toBe('done');
    expect(s.fake.lines.at(-1)!.vendor).toBe('openai');
  });
  it('the group\'s pictures go with the group message, a task\'s own with its task message (C7)', async () => {
    const picture = (base64: string) => ({ mime: 'image/png' as const, base64 });
    const s = start(() => say('done'), { spec: { context: { system: ['APP', 'ROLE'], group: 'GROUP', task: 'TASK', hash: 'h', tokens: 10, pictures: [picture('AAAA')], taskPictures: [picture('BBBB')] } } });
    await end(s);
    const [, group, own] = s.asked[0]!.messages.map((m) => JSON.stringify(m.content));
    expect([group!.includes('AAAA'), group!.includes('BBBB'), own!.includes('AAAA'), own!.includes('BBBB')]).toEqual([true, false, false, true]);
  });
  describe('with one vendor only', () => {
    const ember = (c: HarnessConfig): void => { c.settings.jobs.screen.model = 'muse-ember-1.1'; c.settings.jobs.screen.backup = 'muse-spark-1.3'; };
    const busy: PracticeReply = { error: { status: 429, code: 'rate_limit_error', retryAfterS: 60 } };
    it('a busy model is asked again after the time it names, then its stronger sister takes over', async () => {
      const s = start((_r, n) => (n <= 6 ? busy : say('done')), { config: ember });
      const from = s.clock.ms();
      expect((await end(s)).kind).toBe('done');
      expect(s.fake.lines.map((l) => l.model)).toEqual([...Array.from({ length: 6 }, () => 'muse-ember-1.1'), 'muse-spark-1.3']);
      expect(s.clock.ms() - from).toBeGreaterThanOrEqual(5 * 60_000);
    });
    it('a model that is down goes over too, although its breaker is open', async () => {
      const s = start((_r, n) => (n <= 6 ? { error: { status: 503 } } : say('done')), { config: ember });
      expect((await end(s)).kind).toBe('done');
      expect(s.fake.lines.at(-1)!.model).toBe('muse-spark-1.3');
    });
    it('an account without money or with a wrong key is not asked again through the other model', async () => {
      for (const [status, problem] of [[402, 'billing'], [401, 'key']] as const) {
        const s = start(() => ({ error: { status, message: 'no' } }), { config: ember });
        expect(await end(s)).toMatchObject({ kind: 'provider', problem });
        expect(s.fake.lines).toHaveLength(1);
      }
    });
  });
  it('a refusal is tried once more by the same model before any backup (C6)', async () => {
    const s = start((_r, n) => (n === 1 ? { error: { message: 'The model refused to complete the request' } } : say('done')));
    expect((await end(s)).kind).toBe('done');
    expect(s.asked).toHaveLength(2);
    expect(new Set(s.fake.lines.map((l) => l.model))).toEqual(new Set([s.port.resolve('screen').record.id]));
  });
  it('refused by both models, too long, and a bad request each have their own end', async () => {
    expect((await end(start(() => ({ error: { message: 'The model refused to complete the request' } })))).kind).toBe('refused');
    expect((await end(start(() => ({ error: { status: 400, message: 'prompt is too long: 2 tokens > 1 maximum' } })))).kind).toBe('handover');
    expect((await end(start(() => ({ error: { status: 400, message: 'unknown field' } })))).kind).toBe('harness_fault');
  });
  it('a silent model is aborted and asked again', async () => {
    const s = start((_r, n) => (n === 1 ? { text: 'x', silentMs: 100_000_000 } : say('done')));
    expect((await end(s)).kind).toBe('done');
    expect(s.asked).toHaveLength(2);
  });
});

describe('tools', () => {
  it('a tool that hangs and ignores the signal is cut at its own limit', async () => {
    const s = start((_r, n) => (n === 1 ? say('write', { path: 'a' }) : say('done')), { tools: [tool('write', () => new Promise(() => undefined))] });
    expect((await end(s)).kind).toBe('done');
    expect(JSON.stringify(s.asked[1]!.messages)).toContain('error timeout: write took longer than 5 s');
  });
  it('bad arguments get one short line and never run', async () => {
    const schema = { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] };
    const s = start((_r, n) => (n === 1 ? say('write', { wrong: 1 }) : n === 2 ? { toolCalls: [{ name: 'write', arguments: {}, bad: 'not JSON' }] } : say('done')), { tools: [tool('write', () => ({ text: 'ok' }), { parameters: schema })] });
    expect((await end(s)).kind).toBe('done');
    expect(s.ran).toEqual(['done']);
    expect(JSON.stringify(s.asked[1]!.messages)).toContain('error bad_args: missing path. Call write again');
  });
  it('only reads run side by side; a reply with any other tool runs one at a time, in order', async () => {
    let now = 0;
    let most = 0;
    const slow = async (): Promise<ToolResult> => {
      now += 1;
      most = Math.max(most, now);
      await new Promise((r) => setImmediate(r));
      now -= 1;
      return { text: `r${Math.random()}` };
    };
    const reads = Array.from({ length: 12 }, () => ({ name: 'read', arguments: {} }));
    const s = start((_r, n) => (n === 1 ? { toolCalls: reads } : say('done')), { tools: [tool('read', slow)] });
    await end(s);
    expect(most).toBe(8);
    most = 0;
    const mixed = start((_r, n) => (n === 1 ? { toolCalls: [...reads.slice(0, 3), { name: 'write', arguments: { path: 'a' } }] } : say('done')), { tools: [tool('read', slow)] });
    await end(mixed);
    expect([most, mixed.ran]).toEqual([1, ['read', 'read', 'read', 'write', 'done']]);
  });
  it('the same picture is not added twice, and pictures stop at the limit', async () => {
    const png = (n: number) => [{ mime: 'image/png' as const, base64: `cGlj${n}` }];
    const s = start((_r, n) => (n < 6 ? say('look', { n }) : say('done')), { config: (c) => (c.settings.pictures.max = 2), tools: [tool('look', (i) => ({ text: `look ${String(i['n'])}`, pictures: png(Number(i['n']) < 3 ? 1 : Number(i['n'])) }))] });
    await end(s);
    const sent = JSON.stringify(s.asked.at(-1)!.messages);
    expect(sent.match(/"type":"image"/g)).toHaveLength(2);
    expect(sent).toContain('same as before');
    expect(sent).toContain('No picture');
  });
  it('active minutes leave out the time in a tool that waits for the gate', async () => {
    const s = start(() => say('done'), { tools: [tool('done', async () => (await s.clock.sleep(3_600_000), { text: 'pass', ends: 'done' }), { timeoutMs: null })] });
    const result = await until(s.clock, s.handle.result, 30_000); // an hour in steps of a second is slow on a busy machine
    expect(result.kind).toBe('done');
    expect(result.used.active_ms).toBeLessThan(60_000);
  });
  it('capped: active minutes', async () => {
    const s = start((_r, n) => ({ ...say('write', { path: `f${n}` }), delayMs: 40_000 }), { limits: { minutes: 2 } });
    expect((await end(s)).kind).toBe('capped');
    expect(s.asked.length).toBeLessThan(5);
  });
  it('a planted key never reaches the model or the transcript', async () => {
    const key = `sk-${'a1B2'.repeat(8)}`;
    const s = start((_r, n) => (n === 1 ? say('read') : say('done')), { tools: [tool('read', () => ({ text: `KEY ${key}` }))] });
    await end(s);
    expect(JSON.stringify([...s.fake.rows.values(), s.asked])).not.toContain(key);
  });
  it('notes arrive after the tool results and before the next request', async () => {
    let n = 0;
    const s = start((_r, i) => (i === 1 ? say('write', { path: 'a' }) : say('done')), { notes: async () => ((n += 1) === 1 ? ['Shared change, revision 13.'] : []) });
    await end(s);
    expect(s.asked[1]!.messages.slice(-2).map((m) => m.role)).toEqual(['toolResult', 'system']);
  });
});

it('edits that undo each other are stopped (5.1)', async () => {
  const s = start((_r, n) => say('edit', { path: 'a', edits: [n % 2 ? { oldText: '1', newText: '2' } : { oldText: '2', newText: '1' }] }), { tools: [tool('edit', () => ({ text: `ok ${Math.random()}` }))] });
  expect(await end(s)).toMatchObject({ kind: 'stalled', why: expect.stringContaining('undo each other') as string });
});
it('a front is warm by the hash of its blocks, and cold again after its life (6.6)', async () => {
  const s = start(() => say('done'));
  expect(s.port.warmed('screen', 'h')).toBe(false);
  await end(s);
  expect(s.port.warmed('screen', 'h')).toBe(true);
  expect(s.port.warmed('screen', 'other')).toBe(false);
  await s.clock.advance(3_600_000);
  expect(s.port.warmed('screen', 'h')).toBe(false);
});
it('the built-in practice engine looks, writes, checks and ends', async () => {
  const engine = defaultPractice(() => ({ files: [{ path: 'a.ts', content: '1' }, { path: 'b.ts', content: '2' }] }));
  const s = start(() => ({}), { tools: [tool('glob', () => ({ text: '' })), tool('check', () => ({ text: 'pass' }))], engine });
  expect((await end(s)).kind).toBe('done');
  expect(s.ran).toEqual(['glob', 'write', 'write', 'check', 'done']);
});

it('replays a saved conversation and answers the call that was interrupted (5.9)', async () => {
  const s = start((_r, n) => (n === 1 ? say('write', { path: 'a' }) : say('done')));
  await end(s);
  const rows = s.fake.rows.get('cnv_1')!;
  s.fake.rows.set('cnv_1', rows.slice(0, 4)); // the process died before the result was written
  expect((await until(s.clock, s.again({}).result)).kind).toBe('done');
  const last = s.asked.at(-1)!.messages;
  expect(last.slice(0, 3)).toEqual(s.asked[0]!.messages);
  expect(JSON.stringify(last.at(-1))).toContain('interrupted by a restart');
});
