/** What a build with Meta's key alone sends, and what it makes of the answers. A fake transport: nothing leaves the machine. */
import { normalizeContext } from '@earendil-works/pi-ai';
import type { Api, AssistantMessage, AssistantMessageEventStream, Model, TranscriptContext } from '@earendil-works/pi-ai';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/index.ts';
import type { CallIdentity, JobName } from '../../../src/contracts/index.ts';
import { JOBS } from '../../../src/contracts/index.ts';
import { FakeClock } from '../../../src/core/index.ts';
import { createModelPort } from '../../../src/models/index.ts';
import { fakeState, until, who } from './helpers.ts';

const env = { META_API_KEY: 'fake-key-m-123', LLM_MODE: 'live' };
const message = { type: 'message', id: 'msg_1', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: 'Yes.', annotations: [] }] };
const answer = (usage: object) => (): Response => new Response([
  { type: 'response.created', response: { id: 'resp_1' } },
  { type: 'response.output_item.added', output_index: 0, item: { ...message, status: 'in_progress', content: [] } },
  { type: 'response.output_item.done', output_index: 0, item: message },
  { type: 'response.completed', response: { id: 'resp_1', status: 'completed', usage } },
].map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
const USAGE = { input_tokens: 60_000, output_tokens: 2_000, total_tokens: 62_000, input_tokens_details: { cached_tokens: 50_000 }, output_tokens_details: { reasoning_tokens: 1_500 } };

function world(reply: () => Response) {
  const clock = new FakeClock();
  const fake = fakeState();
  const config = loadConfig({ envFile: '/nonexistent/.env', env });
  const port = createModelPort({ config, state: fake.state, clock, env, random: () => 0.5 });
  const sent: Record<string, unknown>[] = [];
  const fetch = async (_url: unknown, init: RequestInit): Promise<Response> => {
    sent.push(JSON.parse(String(init.body)) as Record<string, unknown>);
    return reply();
  };
  const call = (job: JobName, id: Partial<CallIdentity> = {}, backup = false): Promise<AssistantMessage> => {
    const s = port.streamFor(port.resolve(job, { backup }), who({ job, ...id }));
    const context = normalizeContext({ systemPrompt: 'app', messages: [{ role: 'user', content: 'hello', timestamp: 0 }] });
    return until(clock, (s.streamFn as (m: Model<Api>, c: TranscriptContext, o: object) => AssistantMessageEventStream)(s.model as Model<Api>, context, { fetch }).result(), 100);
  };
  return { ...fake, config, port, sent, call };
}

describe('a request to Meta', () => {
  it('of every job says its effort (Ember would take the dearest by itself) and its largest answer', async () => {
    const w = world(answer(USAGE));
    for (const job of JOBS) {
      await w.call(job);
      const { level, output } = w.config.settings.jobs[job];
      expect([job, w.sent.at(-1)]).toEqual([job, expect.objectContaining({ max_output_tokens: output, reasoning: expect.objectContaining({ effort: level }) })]);
    }
  });
  it('carries one cache key and one random ID for the whole build, and another for the next build', async () => {
    const w = world(answer(USAGE));
    await w.call('screen', { conversation: 'cnv_1', group: 'G1' });
    await w.call('fixer', { conversation: 'cnv_2', group: 'G2' });
    await w.call('kit', { conversation: 'cnv_3' });
    await w.call('screen', { build: 'bld_2' });
    const seen = (name: string): unknown[] => w.sent.map((body) => body[name]);
    expect(seen('prompt_cache_key')).toEqual(['bld_1', 'bld_1', 'bld_1', 'bld_2']);
    const ids = seen('safety_identifier');
    expect(ids[0]).toMatch(/^[0-9a-f]{32}$/);
    expect(ids.slice(1).map((id) => id === ids[0])).toEqual([true, true, false]);
  });
});

describe('the answer of Meta', () => {
  it('puts the cached tokens in the ledger and prices them as cached', async () => {
    const w = world(answer(USAGE));
    await w.call('screen');
    await w.call('kit');
    expect(w.lines.map((l) => [l.model, l.input, l.cache_read, l.cache_write, l.output, l.reasoning])).toEqual([
      ['muse-ember-1.1', 10_000, 50_000, 0, 2_000, 1_500], ['muse-spark-1.3', 10_000, 50_000, 0, 2_000, 1_500]]);
    // Ember 0.07 / 0.002 / 0.35 and Spark 1.25 / 0.15 / 4.25 USD a million
    expect(w.lines.map((l) => l.cost_micro_usd)).toEqual([700 + 100 + 700, 12_500 + 7_500 + 8_500]);
  });
  it('a 429 is waited for as long as it asks, and after the last try the words are plain', async () => {
    const w = world(() => new Response('{"error":{"message":"Too many requests"}}', { status: 429, headers: { 'retry-after': '60', 'content-type': 'application/json' } }));
    const reply = await w.call('screen');
    const problem = w.port.sort(reply);
    expect(w.port.waitBeforeRetry(problem, 1, reply.errorMessage)).toBe(60_000);
    expect(w.port.waitBeforeRetry(problem, 6, reply.errorMessage)).toBeNull();
    expect(w.port.otherModelHelps!(problem, reply.errorMessage!)).toBe(true);
    expect(w.port.plainWords!(problem, reply.errorMessage!)).toMatch(/too busy/);
  });
  it.each([[402, '', 'billing', /no credit/], [400, '{"error":{"message":"Missing required parameter: safety_identifier"}}', 'key', /safety identifier/]])('a %i is not asked again, and is said in plain words', async (status, body, problem, words) => {
    const w = world(() => new Response(body, { status, headers: { 'content-type': 'application/json' } }));
    const reply = await w.call('screen');
    expect(w.port.sort(reply)).toBe(problem);
    expect(w.port.waitBeforeRetry(problem as 'key', 1, reply.errorMessage)).toBeNull();
    expect(w.port.plainWords!(problem as 'key', reply.errorMessage!)).toMatch(words);
  });
});
