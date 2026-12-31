/** web_search through the vendor's own search: what would be sent in live mode, with a fake transport. Nothing leaves the machine. */
import { afterEach, expect, it, vi } from 'vitest';
import { FakeClock } from '../../../src/core/index.ts';
import { createModelPort } from '../../../src/models/index.ts';
import { BOTH_KEYS, fakeState, testConfig, until, who } from './helpers.ts';

const LIMITS = { uses: 3, domains: ['docs.expo.dev'], price_micro_usd: 10_000 };
const sse = (events: { type: string }[]): Response => new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });

const claude = (searched: boolean) => [
  { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'm', content: [], stop_reason: null, usage: { input_tokens: 100, output_tokens: 1 } } },
  ...(searched ? [
    { type: 'content_block_start', index: 0, content_block: { type: 'server_tool_use', id: 's1', name: 'web_search', input: {} } }, { type: 'content_block_stop', index: 0 },
    { type: 'content_block_start', index: 1, content_block: { type: 'web_search_tool_result', tool_use_id: 's1', content: [{ type: 'web_search_result', url: 'https://docs.expo.dev/x', title: 't', encrypted_content: 'e' }] } }, { type: 'content_block_stop', index: 1 },
  ] : []),
  { type: 'content_block_start', index: 2, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index: 2, delta: { type: 'text_delta', text: 'Use the hook.' } },
  { type: 'content_block_stop', index: 2 },
  { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 5 } },
  { type: 'message_stop' },
];
const message = { type: 'message', id: 'msg_1', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: 'Use the hook.', annotations: [] }] };
const gpt = [
  { type: 'response.created', response: { id: 'resp_1' } },
  { type: 'response.output_item.added', output_index: 0, item: { type: 'web_search_call', id: 'ws_1', status: 'in_progress' } },
  { type: 'response.output_item.done', output_index: 0, item: { type: 'web_search_call', id: 'ws_1', status: 'completed' } },
  { type: 'response.output_item.added', output_index: 1, item: { ...message, status: 'in_progress', content: [] } },
  { type: 'response.content_part.added', output_index: 1, content_index: 0, part: { type: 'output_text', text: '', annotations: [] } },
  { type: 'response.output_text.delta', output_index: 1, content_index: 0, delta: 'Use the hook.' },
  { type: 'response.output_item.done', output_index: 1, item: message },
  { type: 'response.completed', response: { id: 'resp_1', status: 'completed', usage: { input_tokens: 100, output_tokens: 5, total_tokens: 105, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } } },
];

afterEach(() => vi.unstubAllGlobals());

async function search(env: Record<string, string>, events: { type: string }[], vendor?: string) {
  const sent: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', async (_url: unknown, init: RequestInit) => { sent.push(JSON.parse(String(init.body)) as Record<string, unknown>); return sse(events); });
  const clock = new FakeClock();
  const fake = fakeState();
  const config = testConfig((c) => {
    c.live = true;
    if (vendor) for (const model of Object.values(c.models)) model.vendor = vendor;
  }, env);
  const port = createModelPort({ config, state: fake.state, clock, env });
  const { job: _job, ...asker } = who({ role: 'fixer', job: 'fixer' });
  const answer = await until(clock, port.search('fixer', asker, { system: 'S', user: 'camera error' }, LIMITS), 100);
  return { answer, sent, fake };
}

it('Claude: its own search tool with the limits and the sites, counted and paid', async () => {
  const { answer, sent, fake } = await search({ ANTHROPIC_API_KEY: BOTH_KEYS.ANTHROPIC_API_KEY }, claude(true));
  expect(sent).toHaveLength(1);
  expect(sent[0]!['tools']).toEqual([{ type: 'web_search_20250305', name: 'web_search', max_uses: 3, allowed_domains: ['docs.expo.dev'] }]);
  expect(answer).toMatchObject({ text: 'Use the hook.', searches: 1 });
  expect(fake.logs.find((l) => l['kind'] === 'model')).toMatchObject({ searches: 1 });
  expect(answer.cost_micro_usd).toBe(fake.lines[0]!.cost_micro_usd);
  expect(fake.lines[0]!.cost_micro_usd).toBeGreaterThan(10_000);
});
it('OpenAI: its own search tool, held to the sites', async () => {
  const { answer, sent } = await search({ OPENAI_API_KEY: BOTH_KEYS.OPENAI_API_KEY }, gpt);
  expect(sent[0]!['tools']).toEqual([{ type: 'web_search', filters: { allowed_domains: ['docs.expo.dev'] } }]);
  expect(sent[0]!['max_tool_calls']).toBe(3);
  expect(answer).toMatchObject({ text: 'Use the hook.', searches: 1 });
});
it('an answer with no search in it says so', async () => {
  const { answer, fake } = await search({ ANTHROPIC_API_KEY: BOTH_KEYS.ANTHROPIC_API_KEY }, claude(false));
  expect(answer.searches).toBe(0);
  expect(fake.lines[0]!.cost_micro_usd).toBeLessThan(10_000);
});
it('a vendor whose search cannot be held to a list of sites is not asked at all', async () => {
  await expect(search({ ANTHROPIC_API_KEY: BOTH_KEYS.ANTHROPIC_API_KEY }, [], 'google')).rejects.toThrow('web search');
});
