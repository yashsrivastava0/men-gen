/** demo.set_row, demo.set_recipe, demo.remove: the demo rows the book gives. */
import { z } from 'zod';
import type { FieldRecord } from '../../contracts/index.ts';
import { demoSet } from '../schema-records.ts';
import { EDITORS, find, operation, refuse, same, text, type Operation } from './draft.ts';

const values = z.record(z.string(), z.unknown());
function fits(f: FieldRecord, v: unknown): boolean {
  if (v === null || v === undefined || v === '') return !f.required;
  if (f.many) return Array.isArray(v);
  if (f.type === 'yes_no') return typeof v === 'boolean';
  if (f.type === 'whole_number' || f.type === 'money') return typeof v === 'number' && Number.isInteger(v);
  if (f.type === 'number') return typeof v === 'number';
  if (f.type === 'choice') return !f.choices.length || f.choices.includes(String(v));
  return ['record', 'other', 'place', 'file', 'picture'].includes(f.type) || typeof v === 'string';
}

export const demoOps: Operation[] = [
  operation({
    op: 'demo.set_row', about: 'Adds a demo row, or changes the one with the same `values.id`.', who: EDITORS,
    args: { thing: text, set: demoSet, values: values.refine((v) => typeof v.id === 'string', 'a row needs a text `id`') },
    example: { thing: 'Task', set: 'typical', values: { id: 'demo_task_9', title: 'Pack the lamp' } },
    run(d, { thing, set, values: row }) {
      const t = find(d.model.things, thing, 'thing');
      const now = d.model.demo.rows.find((r) => r.thing === thing && r.set === set && r.values.id === row.id);
      const next = { ...now?.values, ...row };
      if (now && same(now.values, next)) return d.already(`the row ${String(row.id)} has these values`);
      if (set !== 'broken') for (const [name, v] of Object.entries(row)) {
        const field = find(t.fields, name.split('.')[0]!, `field of ${thing} named`);
        if (!fits(field, v)) refuse('bad_args', `${thing}.${name} is ${field.many ? 'a list of ' : ''}${field.type}${field.choices.length ? ` (${field.choices.join(', ')})` : ''}; ${JSON.stringify(v)} does not fit.`);
      }
      if (now) now.values = next; else d.model.demo.rows.push({ thing, set, values: next });
      d.touch(`${thing}:${String(row.id)}`);
    },
  }),
  operation({
    op: 'demo.set_recipe', about: 'Says how to grow the demo rows of a thing and what empty looks like.', who: EDITORS, args: { thing: text, more: text.optional(), empty: text.optional() },
    example: { thing: 'Task', more: 'Twenty more over four weeks.' },
    run(d, { thing, ...given }) {
      find(d.model.things, thing, 'thing');
      const now = d.model.demo.recipes[thing];
      const next = { more: given.more ?? now?.more ?? '', empty: given.empty ?? now?.empty ?? '' };
      if (now && same(now, next)) return d.already(`the recipe of ${thing} says this`);
      d.model.demo.recipes[thing] = next;
      d.touch(`${thing}:recipe`);
    },
  }),
  operation({
    op: 'demo.remove', about: 'Removes one demo row, or with no `id` all rows of a set.', who: EDITORS, removes: true, args: { thing: text, set: demoSet, id: text.optional() },
    example: { thing: 'Task', set: 'typical', id: 'demo_task_9' },
    run(d, { thing, set, id }) {
      const left = d.model.demo.rows.filter((r) => !(r.thing === thing && r.set === set && (id === undefined || r.values.id === id)));
      if (left.length === d.model.demo.rows.length) return d.already(`there is no such row of ${thing}`);
      d.model.demo.rows = left;
      d.touch(id ? `${thing}:${id}` : `${thing}:${set}`);
    },
  }),
];
