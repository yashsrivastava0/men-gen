/** A small computer runs fewer heavy jobs side by side; a large one keeps the settings. */
import { describe, expect, it } from 'vitest';
import { isSmallMachine, seatsFor } from '../../../src/core/index.ts';

const gb = (n: number): number => n * 2 ** 30;

describe('seats by memory', () => {
  it('holds a 16 GB computer to the smaller number and leaves a 32 GB one as set', () => {
    expect([isSmallMachine(gb(16)), isSmallMachine(gb(32))]).toEqual([true, false]);
    expect([seatsFor(3, 2, gb(16)), seatsFor(3, 2, gb(32)), seatsFor(1, 2, gb(8))]).toEqual([2, 3, 1]);
  });
});
