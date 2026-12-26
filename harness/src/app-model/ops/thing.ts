/** thing.add, thing.remove: a kind of stored data. */
import { z } from 'zod';
import { thingRecord } from '../schema-records.ts';
import { EDITORS, operation, same, text, type Operation } from './draft.ts';
import { fullField, newField } from './field.ts';

export const thingOps: Operation[] = [
  operation({
    op: 'thing.add', about: 'Adds a kind of data with its fields. An `id` field is added when missing.', who: EDITORS,
    args: {
      thing: thingRecord.pick({ label: true, means: true, whose: true, how_many: true, states: true, moves: true, unique: true, on_delete: true }).partial()
        .extend({ name: text.min(1), id: text.optional(), fields: z.array(newField).min(1) }).strict(),
    },
    example: { thing: { name: 'Note', means: 'a short note', fields: [{ name: 'text', type: 'text', required: true }] } },
    run(d, { thing: { name, id, fields, ...rest } }) {
      const now = d.model.things[name];
      const all = fields.some((f) => f.name === 'id') ? fields : [{ name: 'id', type: 'id' as const, required: true, means: 'number of the record' }, ...fields];
      if (now) {
        if (same(now.field_order, all.map((f) => f.name)) && all.every((f) => now.fields[f.name]?.type === f.type)) return d.already(`the thing ${name} exists`);
        d.clash(`The thing ${name}`, now.field_order);
      }
      d.model.things[name] = {
        label: name, means: '', whose: '', how_many: '', states: [], moves: [], unique: [], on_delete: 'unknown', ...rest,
        id: d.givenId(id, 'ENT-H'), fields: Object.fromEntries(all.map((f) => [f.name, fullField(f, d.ctx.by)])), field_order: all.map((f) => f.name),
        screens: [], by: d.ctx.by,
      };
      d.assigned = { thing: { name, id: d.assigned.id, fields, ...rest } };
      d.touch(name);
    },
  }),
  operation({
    op: 'thing.remove', about: 'Removes a kind of data that nothing uses, with its demo rows.', who: EDITORS, removes: true,
    args: { thing: text }, example: { thing: 'Note' },
    run(d, { thing }) {
      const t = d.model.things[thing];
      if (!t) return d.already(`there is no thing ${thing}`);
      d.bookFact(t.by, `The thing ${thing}`);
      delete d.model.things[thing];
      delete d.model.demo.recipes[thing];
      d.model.demo.rows = d.model.demo.rows.filter((r) => r.thing !== thing);
      d.retire(t.id, thing);
    },
  }),
];
