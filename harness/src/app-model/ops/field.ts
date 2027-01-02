/** field.add, field.change, field.remove: the fields of a stored thing. */
import { z } from 'zod';
import type { FieldRecord } from '../../contracts/index.ts';
import { fieldRecord } from '../schema-records.ts';
import { ASKERS, close, EDITORS, find, operation, refuse, same, text, type Operation } from './draft.ts';

const values = fieldRecord.omit({ by: true, name: true, fill: true }).partial().strict();
export const newField = values.extend({ name: text.min(1), type: fieldRecord.shape.type }).strict();
export function fullField(f: z.infer<typeof newField>, by: string): FieldRecord {
  return { book_type: f.type, required: false, many: false, choices: [], refers_to: '', unit: '', limits: '', means: '', written_by: '', seen_by: '', formula: '', example: '', ...f, by };
}

export const fieldOps: Operation[] = [
  operation({
    op: 'field.add', about: 'Adds a field to a thing. Optional, unless `fill` gives a value for the rows that exist.', who: ASKERS,
    args: { thing: text, field: newField, fill: z.unknown().optional() },
    example: { thing: 'Task', field: { name: 'minutes', type: 'whole_number', required: false, means: 'how long it takes' } },
    run(d, { thing, field, fill }) {
      const t = find(d.model.things, thing, 'thing');
      const record = fullField(field, d.ctx.by);
      const now = t.fields[field.name];
      if (now) {
        const { by: _a, ...old } = now;
        const { by: _b, ...wanted } = record;
        const asked = Object.keys(field) as (keyof typeof wanted)[];
        if (asked.every((k) => same(old[k as keyof typeof old], wanted[k]))) return d.already(`${thing} has the field ${field.name}`);
        d.clash(`The field ${thing}.${field.name}`, old);
      }
      if (record.required && fill === undefined) refuse('bad_args', `${thing}.${field.name} is required, but rows that exist have no value for it. Make it optional, or give \`fill\`.`);
      if (record.type === 'choice' && !record.choices.length) refuse('bad_args', `${thing}.${field.name} is a choice: list its \`choices\`.`);
      const relative = typeof fill === 'string' && /^@(day|moment)/.test(fill);
      if (relative) refuse('bad_args', `\`fill\` goes into rows people saved too, so it is a plain value, such as ${field.type === 'moment' ? '2027-01-02T09:00:00Z' : '2027-01-02'}, not "${String(fill)}".`);
      t.fields[field.name] = fill === undefined ? record : { ...record, fill }; // the step for saved rows writes it (generators/data/seeds)
      t.field_order.push(field.name);
      if (fill !== undefined) for (const row of d.model.demo.rows) if (row.thing === thing) row.values[field.name] ??= fill;
      d.touch(`${thing}.${field.name}`);
    },
  }),
  operation({
    op: 'field.change', about: 'Changes a field of a thing, not its name.', who: EDITORS,
    args: { thing: text, field: text, set: values }, example: { thing: 'Task', field: 'title', set: { limits: '1 to 80 letters' } },
    run(d, { thing, field, set }) {
      const f = find(find(d.model.things, thing, 'thing').fields, field, `field of ${thing} named`);
      d.change(`${thing}.${field}`, f, set as Partial<FieldRecord>, { fixed: ['type', 'required', 'many', 'refers_to', 'choices'] });
    },
  }),
  operation({
    op: 'field.remove', about: 'Removes a field that nothing uses any more.', who: EDITORS, removes: true,
    args: { thing: text, field: text }, example: { thing: 'Task', field: 'minutes' },
    run(d, { thing, field }) {
      const t = d.model.things[thing];
      if (!t?.fields[field]) return d.already(`${thing} has no field ${field}.${close(t?.fields ?? {}, field)}`);
      d.bookFact(t.fields[field].by, `${thing}.${field}`);
      delete t.fields[field];
      t.field_order = t.field_order.filter((n) => n !== field);
      for (const row of d.model.demo.rows) if (row.thing === thing) delete row.values[field];
      d.dropped.set(`${thing}.${field}`, d.index);
      d.touch(`${thing}.${field}`);
    },
  }),
];
