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
