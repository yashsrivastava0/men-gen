import { expect, it } from 'vitest';
import { shortRange } from '../../../src/core/index.ts';

it('a number with few steps is told from one that has to be typed', () => {
  expect(shortRange('whole_number', '1 to 6')).toEqual({ min: 1, max: 6, step: 1 });
  expect(shortRange('whole_number', '10 to 60, in steps of 5')).toEqual({ min: 10, max: 60, step: 5 });
  expect(shortRange('whole number', 'from 0 to 4 spoons')).toEqual({ min: 0, max: 4, step: 1 });
  for (const [type, limits] of [['whole_number', '1 to 200'], ['whole_number', ''], ['money', '1 to 6'], ['text', '2 to 30 letters'], ['whole_number', '1 to 10,000']]) expect(shortRange(type!, limits!)).toBeNull();
});
