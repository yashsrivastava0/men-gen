import { describe, expect, it } from 'vitest';
import { lineOf } from '../../../src/cli/live-lines.ts';
import type { HarnessEvent } from '../../../src/contracts/index.ts';

const said = (from: 'harness' | 'user', text: string) => ({ type: 'chat.message', data: { id: 'msg_1', from, text, at: '2027-01-01T00:00:00Z' }, ts: '2027-01-01T00:00:00Z' }) as unknown as HarnessEvent;

describe('the terminal lines', () => {
  it('shows what the harness says, as the state sends it, and not what the user typed', () => {
    expect(lineOf(said('harness', 'I stopped: the money is used up.'))).toBe('I stopped: the money is used up.');
    expect(lineOf(said('user', 'make it blue'))).toBeNull();
  });
});
