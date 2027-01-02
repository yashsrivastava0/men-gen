/** The money guard over all builds: one file, a total for each vendor, `--max-usd` for one run. No network. */
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { normalizeContext } from '@earendil-works/pi-ai';
import type { Api, AssistantMessage, AssistantMessageEventStream, Model, TranscriptContext } from '@earendil-works/pi-ai';
import { describe, expect, it } from 'vitest';
import type { HarnessConfig, JobName } from '../../../src/contracts/index.ts';
import { FakeClock, HARNESS_ROOT } from '../../../src/core/index.ts';
import { createModelPort, VendorTotals } from '../../../src/models/index.ts';
import { fakeState, testConfig, until, who } from './helpers.ts';

const KEYS = { ANTHROPIC_API_KEY: 'practice-key-1', OPENAI_API_KEY: 'sk-fake-openai' };
const newFile = (): string => join(mkdtempSync(join(tmpdir(), 'mobigen-spend-')), 'data', 'spend.jsonl');

/** One Claude answer as the API streams it: 10,000 tokens read, 5,000 written. */
function claudeAnswer(): Response {
  const events = [
    { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', content: [], stop_reason: null, usage: { input_tokens: 10_000, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'done' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 5_000 } },
    { type: 'message_stop' },
  ];
  return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

async function call(o: { job: JobName; file: string; answer?: () => Response; change?: (c: HarnessConfig) => void; maxRun?: number; live?: boolean }) {
  const clock = new FakeClock();
  const config = testConfig((c) => {
    c.live = o.live ?? true;
    c.settings.budget.vendor_total = { anthropic: 200_000 }; // USD 0.20; OpenAI has none here
    o.change?.(c);
  });
  const fake = fakeState();
  const port = createModelPort({ config, state: fake.state, clock, env: KEYS, spendFile: o.file, ...(o.maxRun ? { maxRunMicroUsd: o.maxRun } : {}) });
  const sent: string[] = [];
  const fetch = async (url: unknown): Promise<Response> => {
    sent.push(String(url));
    return o.answer ? o.answer() : new Response('{"error":{"type":"authentication_error","message":"no"}}', { status: 401, headers: { 'content-type': 'application/json' } });
  };
  const one = async (): Promise<AssistantMessage> => {
    const s = port.streamFor(port.resolve(o.job), who({ job: o.job }));
    const context = normalizeContext({ systemPrompt: 'app', messages: [{ role: 'user', content: 'hello', timestamp: 0 }] });
    const stream = (s.streamFn as (m: Model<Api>, c: TranscriptContext, opt: object) => AssistantMessageEventStream)(s.model as Model<Api>, context, { fetch });
    return until(clock, stream.result(), 100);
  };
  return { one, sent, port, clock, ...fake };
}

describe('the total for a vendor over all builds', () => {
  it('a second build is refused an Anthropic call at the total, while another vendor still passes', async () => {
    const file = newFile();
    const first = await call({ job: 'screen', file, answer: claudeAnswer });
    expect((await first.one()).stopReason).toBe('stop');
    const rows = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { vendor: string; cost_micro_usd: number });
    expect(rows).toEqual([expect.objectContaining({ vendor: 'anthropic', model: 'claude-sonnet-5-6', cost_micro_usd: 70_000 })]);

    // another build, with its own ledger: what the first spent still counts
    const second = await call({ job: 'screen', file, answer: claudeAnswer });
    const refused = await second.one();
    expect(refused.errorMessage).toMatch(/^error total: .*anthropic: USD 0\.0700 of USD 0\.20 is spent/);
    // it names the line to change, and that line is the one (O3)
    const line = Number(/raise budget\.vendor_total\.anthropic in config\/settings\.yaml, line (\d+)/.exec(refused.errorMessage ?? '')?.[1]);
    expect(readFileSync(join(HARNESS_ROOT, 'config/settings.yaml'), 'utf8').split('\n')[line - 1]).toMatch(/vendor_total: \{anthropic:/);
    expect(second.sent).toEqual([]);
    expect(second.port.sort(refused)).toBe('billing'); // so the task may move to another vendor

    const other = await call({ job: 'reviewer', file }); // gpt-6.1-sol with these two keys
    await other.one();
    expect(other.sent).toEqual(['https://api.openai.com/v1/responses']);
  });

  it('counts what another process wrote, and a line that is only half written', () => {
    const file = newFile();
    const mine = new VendorTotals(file, { anthropic: 100 });
    const theirs = new VendorTotals(file, { anthropic: 100 });
    expect(mine.fits('anthropic', 100)).toBe(true);
    theirs.add({ ts: 't', build: 'b', vendor: 'anthropic', model: 'm', cost_micro_usd: 60.2 });
    expect(mine.spent('anthropic')).toBe(61);
    expect(mine.fits('anthropic', 40)).toBe(false);
    expect(mine.fits('google', 1_000_000)).toBe(true); // no total
    const release = mine.hold('anthropic', 30);
    expect(mine.fits('anthropic', 20)).toBe(false);
    release();
    expect(mine.fits('anthropic', 39)).toBe(true);
    appendFileSync(file, '{"vendor":"anthropic","cost_micro_usd":');
    expect(mine.spent('anthropic')).toBe(61);
    appendFileSync(file, '9}\n');
    expect(mine.spent('anthropic')).toBe(70);
    writeFileSync(file, ''); // the owner reset it
    expect(mine.spent('anthropic')).toBe(0);
  });

  it('a practice build neither reads nor writes the file', async () => {
    const file = newFile();
    const t = await call({ job: 'screen', file, live: false });
    await t.one();
    expect(existsSync(file)).toBe(false);
    expect(t.sent).toEqual([]);
  });
});

describe('--max-usd', () => {
  it('nothing is sent that could pass it, and spending counts against it', async () => {
    const small = await call({ job: 'screen', file: newFile(), maxRun: 100_000, change: (c) => (c.settings.budget.vendor_total = {}) });
    expect((await small.one()).errorMessage).toMatch(/^error budget/);
    expect(small.sent).toEqual([]);

    const run = await call({ job: 'screen', file: newFile(), answer: claudeAnswer, maxRun: 200_000, change: (c) => (c.settings.budget.vendor_total = {}) });
    expect(run.port.stopsAt?.()).toBe(200_000); // the page names this limit, not the far higher one of the whole build
    expect((await run.one()).stopReason).toBe('stop'); // worst case about USD 0.16
    expect((await run.one()).errorMessage).toMatch(/^error budget/); // 0.07 spent + 0.16 passes 0.20
    expect(run.sent).toHaveLength(1);
    expect(run.port.stopsAt?.()).toBe(200_000); // what was spent since does not move it
    const without = await call({ job: 'screen', file: newFile() });
    expect(without.port.stopsAt?.()).toBeNull();
  });
});

describe('the practice model and an app that real models built', () => {
  const ask = async (file: string, id: string) => {
    const t = await call({ job: 'screen', file, live: false });
    const s = t.port.streamFor(t.port.resolve('screen'), { ...who(), build: id });
    const context = normalizeContext({ systemPrompt: 'app', messages: [{ role: 'user', content: 'hello', timestamp: 0 }] });
    const answer = await until(t.clock, (s.streamFn as (m: Model<Api>, c: TranscriptContext, opt: object) => AssistantMessageEventStream)(s.model as Model<Api>, context, {}).result(), 1);
    return { said: answer.errorMessage ?? '', problem: t.port.sort(answer), plain: t.port.plainWords?.('key', answer.errorMessage ?? '') };
  };
  it('writes nothing into it and says what to type', async () => {
    const file = newFile();
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ ts: 't', build: 'bld_REAL', vendor: 'v', model: 'm', cost_micro_usd: 1 })}\n`);
    const real = await ask(file, 'bld_REAL');
    expect(real.problem).toBe('key');
    expect(`error practice: ${real.plain}`).toBe(real.said);
    expect(real.said).toContain('Start the command again with LLM_MODE=live in front.');
    expect((await ask(file, 'bld_PRACTICE')).said).not.toContain('Real models built this app');
  });
});
