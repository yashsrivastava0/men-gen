/** How far a conversation may grow: past the price step when the model's record says so. */
import { describe, expect, it } from 'vitest';
import type { ResolvedModel, Settings } from '../../../src/contracts/index.ts';
import { Room } from '../../../src/runner/limits.ts';
import { testConfig } from '../models/helpers.ts';

const context: Settings['context'] = { reserve: 20_000, margin: 0.15, handovers_per_task: 2 };
const haiku = (change: { context_cap?: number | undefined } = {}): ResolvedModel => {
  const record = { ...testConfig().models['claude-haiku-5-5']!, ...change };
  return { record, level: 'high', output: 32_000, softCap: null, pictures: 'no', job: 'rules', isBackup: false };
};

describe('the room left in a conversation', () => {
  it('Haiku has room to read and still write: the rules worker read 50,000 tokens', () => {
    const room = new Room();
    room.count(48_000, 2_000, [], 0);
    expect(room.left(haiku(), context, [])).toBeGreaterThan(context.reserve);
  });
  it('a record without a cap still stops at its price step', () => {
    const room = new Room();
    room.count(48_000, 2_000, [], 0);
    expect(room.left(haiku({ context_cap: undefined }), context, [])).toBe(100_000 - 50_000 - 32_000);
  });
});
