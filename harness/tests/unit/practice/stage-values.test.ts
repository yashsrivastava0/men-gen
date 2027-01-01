/** The values a practice test opens a screen with: also for a need that is no ID, such as the chosen size of a drink. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { stage } from '../../../src/compose/practice/test-stage.ts';
import { bookSchema } from '../../../src/intake/book-schema.ts';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { parseValues } from '../../../template/runtime/app/moving/values.ts';

const BOOK = join(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book/records.json');

it('every value a screen needs comes from a demo row and fits its type, or the app would send the test elsewhere', () => {
  const book = bookSchema.parse(JSON.parse(readFileSync(BOOK, 'utf8')));
  const { model } = convertBook(book, { bookHash: 'x', answers: { country: 'IN', currency: 'INR' }, assets: {} });
  for (const s of Object.values(model.screens)) {
    const { values } = stage(model, s);
    expect(parseValues(s.needs, values).wrong, `${s.id}: ${JSON.stringify(values)}`).toEqual([]);
  }
});
