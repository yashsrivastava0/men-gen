/** The values a practice test opens a screen with: also for a need that is no ID, such as the chosen size of a drink. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { practiceAnswers } from '../../../src/compose/practice/index.ts';
import { stage } from '../../../src/compose/practice/test-stage.ts';
import { demoSets } from '../../../src/generators/data/demo.ts';
import { bookSchema } from '../../../src/intake/book-schema.ts';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { parseValues } from '../../../template/runtime/app/moving/values.ts';
import { task } from './models.ts';

const BOOK = join(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book/records.json');

const book = () => convertBook(bookSchema.parse(JSON.parse(readFileSync(BOOK, 'utf8'))), { bookHash: 'x', answers: { country: 'IN', currency: 'INR' }, assets: {} }).model;

it('every value a screen needs comes from a demo row and fits its type, or the app would send the test elsewhere', () => {
  const model = book();
  for (const s of Object.values(model.screens)) {
    const { values } = stage(model, s);
    expect(parseValues(s.needs, values).wrong, `${s.id}: ${JSON.stringify(values)}`).toEqual([]);
  }
});

it('a field starts with what the book says, so a button that hands it on is taken by the next screen', () => {
  const made = practiceAnswers(book(), task({ role: 'screen', kind: 'screen', screen: 'SCR-002', screens: ['SCR-002'] }));
  const code = made.files.find((f) => f.path.endsWith('SCR-002/Screen.tsx'))!.content;
  expect(code).toContain("const form = { size: typed.size ?? ('regular' as const), milk: typed.milk ?? ('none' as const), extra_shot: typed.extra_shot ?? false, vanilla: typed.vanilla ?? false, quantity: typed.quantity ?? 1 };");
});

it('the second look at a screen differs from the first, also in an app where nobody signs in', () => {
  const model = book();
  const rowsOf = (base: 'typical' | 'full' | 'empty' | 'broken') => JSON.stringify(demoSets(model).sets[base]);
  for (const id of Object.keys(model.screens)) {
    const { files } = practiceAnswers(model, task({ role: 'test-writer', kind: 'tests', screen: id, screens: [id] }));
    const state = (name: string) => JSON.parse(files.find((f) => f.path === `tests/${id}/states/${name}.json`)!.content);
    const [one, two] = [state('ready'), state('second')];
    expect(rowsOf(two.base) !== rowsOf(one.base) || JSON.stringify(two.route.values) !== JSON.stringify(one.route.values), id).toBe(true);
  }
});

it('a page that asks only what the first screen asked already is proven by touching a row, not by that call', () => {
  const made = practiceAnswers(book(), task({ role: 'test-writer', kind: 'tests', screen: 'SCR-006', screens: ['SCR-006'] }));
  const code = made.files.find((f) => f.path === 'tests/SCR-006/screen.spec.ts')!.content;
  expect(code).not.toContain('allCalls');
  expect(code).toMatch(/phone\.id\('SCR-006\.open_drink:dr-[\w-]+'\)\.click\(\)/);
  expect(code).toContain("toBe('SCR-002')");
});
