/** A live build with one vendor's key: the models, their prices and what would be sent. Fake keys, nothing leaves the machine. */
import { normalizeContext } from '@earendil-works/pi-ai';
import type { Api, AssistantMessage, AssistantMessageEventStream, Model, TranscriptContext } from '@earendil-works/pi-ai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { JobName } from '../../../src/contracts/index.ts';
import { loadConfig } from '../../../src/config/index.ts';
import { JOBS } from '../../../src/contracts/index.ts';
import { FakeClock } from '../../../src/core/index.ts';
import { createModelPort, listedPrice, noKeyHelp } from '../../../src/models/index.ts';
import { costOf, worstCase } from '../../../src/models/price.ts';
import { BOTH_KEYS, fakeState, testConfig, until, who } from './helpers.ts';

const A = { ANTHROPIC_API_KEY: BOTH_KEYS.ANTHROPIC_API_KEY };
const O = { OPENAI_API_KEY: BOTH_KEYS.OPENAI_API_KEY };
const M = { META_API_KEY: 'fake-key-m-123' };
afterEach(() => vi.unstubAllGlobals());

type Sent = { url: string; headers: Headers; body: Record<string, unknown> };
const refusing = (sent: Sent[]) => async (url: unknown, init: RequestInit): Promise<Response> => {
  sent.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) as Record<string, unknown> });
  return new Response('{"error":{"type":"authentication_error","message":"no"}}', { status: 401, headers: { 'content-type': 'application/json' } });
};
function live(env: Record<string, string>, change: (budget: { build: number; phase: number }) => void = () => undefined) {
  const clock = new FakeClock();
  const config = testConfig((c) => { c.live = true; change(c.settings.budget); }, env);
  const fake = fakeState();
  return { clock, config, ...fake, port: createModelPort({ config, state: fake.state, clock, env }) };
}
async function send(env: Record<string, string>, job: JobName, budget?: (b: { build: number; phase: number }) => void): Promise<{ sent: Sent[]; reply: AssistantMessage }> {
  const t = live(env, budget);
  const sent: Sent[] = [];
  const s = t.port.streamFor(t.port.resolve(job), who({ job }));
  const context = normalizeContext({ systemPrompt: 'app', messages: [{ role: 'user', content: 'hello', timestamp: 0 }] });
  const stream = (s.streamFn as (m: Model<Api>, c: TranscriptContext, o: object) => AssistantMessageEventStream)(s.model as Model<Api>, context, { fetch: refusing(sent) });
  return { sent, reply: await until(t.clock, stream.result(), 100) };
}

describe('prices of every model a set of keys can pick', () => {
  it.each([['anthropic', A], ['openai', O], ['meta', M]])('%s alone: a price for each, and the same as the library lists', (vendor, env) => {
    const { port } = live(env);
    for (const job of JOBS) {
      for (const backup of [false, true]) {
        const { record, output } = port.resolve(job, { backup });
        expect(record.vendor).toBe(vendor);
        expect(worstCase(record, 1000, 0, output)).toBeGreaterThan(0);
        expect([record.id, listedPrice(record)]).toEqual([record.id, 'same']);
      }
    }
  });
  it('the reservation takes the dearest input price, also where writing the cache costs nothing extra', () => {
    const record = structuredClone(testConfig().models['gpt-6.1-sol']!);
    record.price = { input: 1_000_000, output: 1_000_000, read: 1, write_short: 1, write_long: 1 };
    expect(worstCase(record, 1000, 0, 0)).toBe(costOf(record, { input: 1000, output: 0, cacheRead: 0, cacheWrite: 0 }));
  });
});

describe('the live request with one key', () => {
  it('OpenAI: each job asks its own model with the key, the output cap, the level and the cache key', async () => {
    for (const [job, model, cap] of [['screen', 'gpt-6.1-terra', 16000], ['data', 'gpt-6-luna', 8000], ['kit', 'gpt-6.1-sol', 32000]] as const) {
      const { sent } = await send(O, job);
      expect(sent).toHaveLength(1);
      const { url, headers, body } = sent[0]!;
      expect(url).toBe('https://api.openai.com/v1/responses');
      expect(headers.get('authorization')).toBe(`Bearer ${O.OPENAI_API_KEY}`);
      expect(body).toMatchObject({ model, max_output_tokens: cap, store: false, prompt_cache_key: 'bld_1' });
      expect(JSON.stringify(body)).toContain(`"effort":"${job === 'screen' ? 'medium' : 'high'}"`); // screen is pinned by the helper
    }
  });
  it('Meta: its own address and key, the Responses shape, a level and the cache key, and nothing it refuses', async () => {
    for (const [job, model] of [['data', 'muse-ember-1.1'], ['kit', 'muse-spark-1.3']] as const) {
      const { sent } = await send(M, job);
      expect(sent).toHaveLength(1);
      const { url, headers, body } = sent[0]!;
      expect(url).toBe('https://api.meta.ai/v1/responses');
      expect(headers.get('authorization')).toBe(`Bearer ${M.META_API_KEY}`);
      expect(body).toMatchObject({ model, store: false, prompt_cache_key: 'bld_1', reasoning: { effort: 'high' }, include: ['reasoning.encrypted_content'] });
      expect(body['temperature'] ?? body['truncation'] ?? body['prompt_cache_options']).toBeUndefined();
    }
  });
  it('Anthropic: review goes to another Claude model, with adaptive thinking and no fallback list', async () => {
    const { sent } = await send(A, 'reviewer');
    expect(sent).toHaveLength(1);
    const { url, headers, body } = sent[0]!;
    expect(url).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/messages/);
    expect(headers.get('x-api-key')).toBe(A.ANTHROPIC_API_KEY);
    expect(body).toMatchObject({ model: 'claude-sonnet-5-6', max_tokens: 32000, thinking: { type: 'adaptive' } });
    expect(body['fallbacks']).toBeUndefined();
    expect(body['temperature']).toBeUndefined();
  });
  it.each([['anthropic', A], ['openai', O]])('%s alone: the money limit holds, and nothing is sent without room', async (_vendor, env) => {
    const { sent, reply } = await send(env, 'screen', (b) => { b.build = 1000; b.phase = 1000; });
    expect(sent).toEqual([]);
    expect(reply.errorMessage).toMatch(/^error budget/);
  });
});

describe('phase 0 with the keys there are', () => {
  it('asks only the vendor that has a key', async () => {
    const sent: Sent[] = [];
    vi.stubGlobal('fetch', refusing(sent));
    const t = live(O);
    const items = await until(t.clock, t.port.probe(['screen', 'data', 'reviewer']), 100);
    expect(sent.length).toBeGreaterThan(0);
    expect(new Set(sent.map((s) => new URL(s.url).host))).toEqual(new Set(['api.openai.com']));
    expect(items.filter((i) => i.id === 'R2').every((i) => i.say.startsWith('gpt-'))).toBe(true);
  });
  it('an Anthropic key alone: every job of a build asks Anthropic only, Sonnet and Haiku, no Opus (O2)', async () => {
    const sent: Sent[] = [];
    vi.stubGlobal('fetch', refusing(sent));
    const t = live(A);
    await until(t.clock, t.port.probe([...JOBS]), 100);
    expect(new Set(sent.map((s) => new URL(s.url).host))).toEqual(new Set(['api.anthropic.com']));
    expect(new Set(sent.map((s) => String(s.body['model'])))).toEqual(new Set(['claude-sonnet-5-6', 'claude-haiku-5-5']));
  });
  it('one model for every job and no key for it: the blocker names that vendor only, also when another key is there', async () => {
    const clock = new FakeClock();
    const config = loadConfig({ model: 'muse-spark-1.3', envFile: '/nonexistent/.env', env: { ...A, LLM_MODE: 'live' } });
    const fake = fakeState();
    const items = await createModelPort({ config, state: fake.state, clock, env: A }).probe([...JOBS]);
    expect(fake.lines).toEqual([]);
    expect(items.map((i) => [i.id, i.verdict])).toEqual([['R1', 'pass'], ['R2', 'fail']]);
    expect(items[1]!.do).toBe('Put the key in the .env at the top of the repository: META_API_KEY.');
  });
  it('with no key: one plain blocker that names both variables, and no call', async () => {
    const sent: Sent[] = [];
    vi.stubGlobal('fetch', refusing(sent));
    const t = live({});
    const items = await t.port.probe([...JOBS]);
    expect(sent).toEqual([]);
    expect(t.lines).toEqual([]);
    expect(items.map((i) => [i.id, i.verdict])).toEqual([['R1', 'pass'], ['R2', 'fail']]);
    expect(items[1]!.do).toBe('Put one key in the .env at the top of the repository: META_API_KEY or ANTHROPIC_API_KEY or OPENAI_API_KEY or GEMINI_API_KEY. One vendor is enough.');
    expect(noKeyHelp(t.config.models, t.config.choices)).toBe(items[1]!.do);
  });
});
