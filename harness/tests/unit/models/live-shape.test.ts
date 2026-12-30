/** The real vendor adapters with a fake transport: what would be sent in live mode. Nothing leaves the machine. */
import { normalizeContext } from '@earendil-works/pi-ai';
import type { Api, AssistantMessage, AssistantMessageEventStream, Message, Model, TranscriptContext } from '@earendil-works/pi-ai';
import { expect, it } from 'vitest';
import type { JobName } from '../../../src/contracts/index.ts';
import { FakeClock } from '../../../src/core/index.ts';
import { createModelPort } from '../../../src/models/index.ts';
import { fakeState, testConfig, until, who } from './helpers.ts';

const text = (t: string) => [{ type: 'text' as const, text: t }];
const messages: Message[] = [
  { role: 'system', content: [...text('APP'), ...text('ROLE')], timestamp: 0, toolsAdded: [{ name: 'read', description: 'd', parameters: { type: 'object', properties: {} } }] },
  { role: 'user', content: text('GROUP'), timestamp: 0 }, { role: 'user', content: text('TASK'), timestamp: 0 },
];
async function send(job: JobName, env: Record<string, string>): Promise<{ reply: AssistantMessage; sent: { url: string; headers: Headers; body: Record<string, never> }[]; clockPort: ReturnType<typeof createModelPort> }> {
  const clock = new FakeClock();
  const port = createModelPort({ config: testConfig((c) => (c.live = true)), state: fakeState().state, clock, env });
  const sent: { url: string; headers: Headers; body: Record<string, never> }[] = [];
  const fetch = async (url: unknown, init: RequestInit): Promise<Response> => {
    sent.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) as Record<string, never> });
    return new Response('{"type":"error","error":{"type":"rate_limit_error","message":"slow down"}}', { status: 429, headers: { 'retry-after': '7', 'content-type': 'application/json' } });
  };
  const s = port.streamFor(port.resolve(job), who({ job }));
  const stream = (s.streamFn as (m: Model<Api>, c: TranscriptContext, o: object) => AssistantMessageEventStream)(s.model as Model<Api>, normalizeContext({ messages }), { fetch });
  return { reply: await until(clock, stream.result(), 100), sent, clockPort: port };
}

it('Claude: one request without a library retry, no message thread, no attribution, the level set, the wait read', async () => {
  const { reply, sent, clockPort } = await send('screen', { ANTHROPIC_API_KEY: 'practice-key-1' });
  expect(sent).toHaveLength(1);
  const { body, headers } = sent[0]!;
  expect(headers.get('x-api-key')).toBe('practice-key-1');
  expect(body['thread']).toBeUndefined();
  expect(body['fallbacks']).toBeUndefined();
  expect(body['max_tokens']).toBe(16000);
  expect(JSON.stringify(body['messages'])).toContain('"effort":"medium"');
  expect(JSON.stringify(body).match(/cache_control/g)).toHaveLength(4);
  expect(JSON.stringify([...headers])).not.toContain('pi.dev');
  expect(clockPort.waitBeforeRetry(clockPort.sort(reply), 1, reply.errorMessage)).toBe(7000);
});
it('OpenAI: the build is the cache key, and the app block, role text and group message end with a breakpoint', async () => {
  const { sent } = await send('reviewer', { OPENAI_API_KEY: 'sk-fake-openai' });
  expect(sent).toHaveLength(1);
  const { body } = sent[0]!;
  expect(body['prompt_cache_key']).toBe('bld_1');
  expect(body['max_output_tokens']).toBe(32000);
  const input = body['input'] as unknown as { role: string; content?: { text: string; prompt_cache_breakpoint?: object }[] }[];
  const front = input.filter((m) => m.role === 'developer' || m.role === 'user').flatMap((m) => (m.content ?? []).map((c) => [c.text, Boolean(c.prompt_cache_breakpoint)]));
  expect(front).toEqual([['APP', true], ['ROLE', true], ['GROUP', true], ['TASK', false]]);
});
it('a missing key is a key problem, and nothing is sent', async () => {
  const { reply, sent, clockPort } = await send('screen', {});
  expect(sent).toEqual([]);
  expect(clockPort.sort(reply)).toBe('key');
});
