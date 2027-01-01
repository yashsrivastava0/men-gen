import { describe, expect, it } from 'vitest';
import { fixRequest } from '../../../src/models/vendors.ts';

const call = (name: string, more: object = {}) => ({ functionCall: { name, args: {} }, ...more });

describe('a conversation another model began, sent to Google', () => {
  const payload = {
    model: 'gemini-helium',
    contents: [
      { role: 'user', parts: [{ text: 'go' }] },
      { role: 'model', parts: [{ text: 'reading' }, call('read'), call('read')] },
      { role: 'user', parts: [{ functionResponse: { name: 'read' } }] },
      { role: 'model', parts: [call('bash', { thoughtSignature: 'c2lnbmVk' })] },
    ],
  };

  it('gets the placeholder on the first unsigned call of each turn, and nowhere else', () => {
    const sent = fixRequest('google', payload) as typeof payload;
    expect(sent.contents[1]!.parts).toEqual([{ text: 'reading' }, call('read', { thoughtSignature: 'skip_thought_signature_validator' }), call('read')]);
    expect(sent.contents[3]).toBe(payload.contents[3]);
    expect(sent.contents[0]).toBe(payload.contents[0]);
    expect(payload.contents[1]!.parts[1]).toEqual(call('read')); // the conversation itself is not changed
  });

  it('other vendors get the request as it was', () => {
    expect(fixRequest('anthropic', payload)).toBe(payload);
  });
});

describe('a picture a tool shows, sent to Meta', () => {
  const picture = (n: number) => ({ type: 'input_image', detail: 'auto', image_url: `data:image/png;base64,${n}` });
  const result = (id: string, output: unknown) => ({ type: 'function_call_output', call_id: id, output });
  const payload = {
    model: 'muse-spark-1.3',
    input: [
      { role: 'user', content: [{ type: 'input_text', text: 'look' }] },
      { type: 'function_call', call_id: 'a', name: 'see' },
      { type: 'function_call', call_id: 'b', name: 'see' },
      result('a', [{ type: 'input_text', text: 'light' }, picture(1)]),
      result('b', [picture(2)]),
      { type: 'function_call', call_id: 'c', name: 'read' },
      result('c', 'plain text'),
    ],
  };

  it('comes from the user after the last result of that turn, because Meta reads no picture elsewhere', () => {
    const sent = fixRequest('meta', payload) as { input: Record<string, unknown>[] };
    expect(sent.input.map((i) => i['type'] ?? i['role'])).toEqual(['user', 'function_call', 'function_call', 'function_call_output', 'function_call_output', 'user', 'function_call', 'function_call_output']);
    expect(sent.input[3]).toEqual(result('a', 'light'));
    expect(sent.input[4]).toEqual(result('b', '(the picture follows)'));
    expect((sent.input[5]!['content'] as unknown[]).slice(1)).toEqual([picture(1), picture(2)]);
    expect(sent.input[7]).toBe(payload.input[6]);
    expect(Array.isArray((payload.input[3] as { output: unknown }).output)).toBe(true); // the conversation itself is not changed
  });
  it('a request without one goes as it was, and the other vendor of the same shape is left alone', () => {
    const plain = { input: payload.input.slice(5) };
    expect(fixRequest('meta', plain)).toEqual(plain);
    expect(fixRequest('openai', payload)).toBe(payload);
  });
});
