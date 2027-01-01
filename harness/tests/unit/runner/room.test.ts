/** How far a conversation may grow: what is sent stays under the price step, unless the model's record says otherwise. */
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
  // `left` is compared with the reserve: a handover comes when left < reserve
  it('what is sent stops short of the price step; the answer is not counted against it (C4)', () => {
    const room = new Room();
    room.count(48_000, 2_000, [], 0);
    expect(room.left(haiku(), context, [])).toBe(100_000 + 15_000 - 50_000);
    room.drop(15_000);
    expect(room.left(haiku(), context, [])).toBe(100_000 + 15_000 - 35_000);
  });
  it('a screen worker that opens at 74,000 tokens still has room to write, under the step', () => {
    const room = new Room();
    room.count(74_000, 2_000, [], 0);
    expect(room.left(haiku(), context, [])).toBeGreaterThan(context.reserve + 15_000);
    room.count(94_000, 2_000, [], 0);
    expect(room.left(haiku(), context, [])).toBeLessThan(context.reserve); // hands over before the step
  });
  it('a record may let it grow past the step', () => {
    const room = new Room();
    room.count(48_000, 2_000, [], 0);
    expect(room.left(haiku({ context_cap: 200_000 }), context, [])).toBe(200_000 + 15_000 - 50_000);
  });
});
