/** A child names its parent in `of`: the key that is exactly that comes before a field that only ends with the same name. */
import { expect, it } from 'vitest';
import { outputTree } from '../../../src/compose/practice/call-outputs.ts';
import type { CallRecord } from '../../../src/contracts/index.ts';

it('keeps the fields of an answer under it, also when a row of a list has a field of that name', () => {
  const field = (type: string, of = '') => ({ type, book_type: type, required: true, many: false, ref: '', of, means: '', with_error: '', choices: [] });
  const out = {
    bookings: field('record'), 'bookings.id': field('id', 'bookings'), 'bookings.gym_class': field('reference', 'bookings'),
    gym_class: field('record'), 'gym_class.id': field('id', 'gym_class'), 'gym_class.name': field('text', 'gym_class'),
  };
  const tree = outputTree({ out, out_order: Object.keys(out) } as unknown as CallRecord);
  const under = (name: string) => tree.find((n) => n.name === name)!.children;

  expect(under('gym_class').map((n) => n.name)).toEqual(['id', 'name']);
  expect(under('bookings').map((n) => [n.name, n.children.length])).toEqual([['id', 0], ['gym_class', 0]]);
});
