/** An answer typed as a thing lists the thing's fields under it, also when one of them has the name of another answer. */
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { readBook } from '../../../src/intake/index.ts';

const BOOK = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');

it('keeps the fields of two thing-typed answers apart', async () => {
  const read = await readBook(BOOK, 20_000_000);
  const book = structuredClone(read.book!);
  const parent = book.things.find((t) => t.name === 'Parent')!;
  const move = book.things.find((t) => t.name === 'Move')!;
  // a field of the first answer has the name of the second one
  parent.fields.push({ ...parent.fields.at(-1)!, id: `${parent.id}.move`, name: 'move', type: 'text' });
  const call = book.operations[0]!;
  const answer = (name: string, type: string) => ({ name, type, many: false, required: true, ref: '', means: 'm', of: '', with_error: '' });
  call.outs = [answer('parent', 'Parent'), answer('move', 'Move')];

  const out = convertBook(book, { bookHash: read.bookHash, answers: { country: null, currency: null }, assets: {} }).model.calls[call.name]!.out;

  expect(out['parent']).toMatchObject({ type: 'record', of: '' });
  expect(out['parent.move']).toMatchObject({ type: 'text', of: 'parent' });
  expect(out['move']).toMatchObject({ type: 'record', of: '' });
  expect(Object.keys(out).filter((k) => k.startsWith('parent.move.'))).toEqual([]);
  expect(Object.keys(out).filter((k) => k.startsWith('move.'))).toEqual(move.fields.map((f) => `move.${f.name}`));
});
