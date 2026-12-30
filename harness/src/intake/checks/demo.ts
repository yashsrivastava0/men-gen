/** B19 demo rows against their fields, and B20 rule examples. The set `broken` may break, so it is not looked at. */
import type { IntakeItem } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import { wrongExample } from './calculator.ts';
import { item } from './item.ts';

type BookField = Book['things'][number]['fields'][number];

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MOMENT = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/;
const whole = (v: unknown) => Number.isInteger(v);
const text = (v: unknown) => typeof v === 'string';
const FITS: Record<string, (v: unknown) => boolean> = {
  id: text, text, email: text, phone_number: text, link: text, picture: text, file: text, reference: text,
  whole_number: whole, money: whole, decimal: (v) => typeof v === 'number', yes_no: (v) => typeof v === 'boolean',
  date: (v) => text(v) && DAY.test(v as string), moment: (v) => text(v) && MOMENT.test(v as string) && !Number.isNaN(Date.parse(v as string)),
  time: (v) => text(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v as string),
};

export function checkDemo(book: Book): IntakeItem {
  const wrong: string[] = [];
  const ids = new Map<string, Set<unknown>>();
  for (const row of book.pretend) ids.set(row.thing, (ids.get(row.thing) ?? new Set()).add(row.values['id']));
  for (const row of book.pretend.filter((r) => r.set !== 'broken')) {
    const at = `${row.thing} ${String(row.values['id'] ?? '?')}`;
    const thing = book.things.find((t) => t.name === row.thing);
    if (!thing) { wrong.push(`${at}: there is no such thing`); continue; }
    for (const name of Object.keys(row.values)) if (!thing.fields.some((f) => f.name === name)) wrong.push(`${at}: ${name} is no field`);
    for (const f of thing.fields) {
      const value = row.values[f.name];
      if (value === null || value === undefined) { if (f.required) wrong.push(`${at}: ${f.name} is missing`); continue; }
      const many = f.many || f.type === 'list';
      if (many !== Array.isArray(value)) { wrong.push(`${at}: ${f.name} should be ${many ? 'a list' : 'one value'}`); continue; }
      for (const one of Array.isArray(value) ? value : [value]) {
        const why = fault(f, one, ids);
        if (why) wrong.push(`${at}: ${f.name} ${why}`);
      }
    }
  }
  return item('B19', 'warn', wrong, 'Some demo rows do not fit their fields.', 'Nothing: the data worker mends them.', 'The demo rows fit their fields and point to real rows.');
}

function fault(f: BookField, value: unknown, ids: Map<string, Set<unknown>>): string {
  if (f.type === 'choice') return f.choices.length === 0 || f.choices.includes(value as string) ? '' : `is ${JSON.stringify(value)}, not one of its choices`;
  if (FITS[f.type] && !FITS[f.type]!(value)) return `is ${JSON.stringify(value)?.slice(0, 40)}, not a ${f.type}`;
  if (f.type === 'reference' && f.refers_to && !ids.get(f.refers_to)?.has(value)) return `points to ${String(value)}, which is no row`;
  return '';
}

export function checkFormulas(book: Book): IntakeItem {
  const wrong = book.rules.map((r) => ({ id: r.id, why: wrongExample(r.example) })).filter((r) => r.why).map((r) => `${r.id}: ${r.why}`);
  const count = book.rules.filter((r) => r.example.formula.trim()).length;
  return item('B20', 'warn', wrong, 'Some rule examples do not give their stated result.', 'Let agent 3 mend them. They get no test.', `All ${count} rule formulas give their stated result.`);
}
