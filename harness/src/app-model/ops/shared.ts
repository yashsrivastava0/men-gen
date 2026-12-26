/** shared.add, shared.change, shared.remove: values the phone keeps and several screens read. */
import { z } from 'zod';
import type { SharedRecord } from '../../contracts/index.ts';
import { sharedField, sharedRecord } from '../schema-records.ts';
import { FIXERS, find, list, operation, refuse, same, text, type Operation } from './draft.ts';

const SETTINGS = ['kept_in', 'owner', 'empty_on', 'reload_on'];
const field = sharedField.partial().extend({ type: sharedField.shape.type }).strict();
const full = (f: z.infer<typeof field>) => ({ many: false, means: '', refers_to: '', choices: [], ...f });
const settings = sharedRecord.omit({ id: true, fields: true, field_order: true, by: true }).partial().strict();

export const sharedOps: Operation[] = [
  operation({
    op: 'shared.add', about: 'Adds a value several screens share.', who: FIXERS,
    args: { name: text.min(1), id: text.optional(), means: text, fields: z.record(z.string(), field), set: settings.omit({ means: true }).optional() },
    example: { name: 'note_draft', means: 'the note being written', fields: { text: { type: 'text' } }, set: { kept_in: 'phone', empty_on: ['sign_out'] } },
    run(d, { name, id, means, fields, set = {} }) {
      const now = d.model.shared[name];
      if (now) {
        if (Object.entries(fields).every(([k, f]) => now.fields[k]?.type === f.type) && Object.keys(fields).length === now.field_order.length) return d.already(`the shared value ${name} exists`);
        d.clash(`The shared value ${name}`, now.fields);
      }
      d.model.shared[name] = {
        id: d.givenId(id, 'SHD-H'), means, fields: Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, full(f)])), field_order: Object.keys(fields),
        kept: '', kept_in: 'memory', owner: 'user', empty_on: ['sign_out', 'other_user'], reload_on: [], emptied_when: [], reload_after: [], written_by: [], read_by: [],
        ...set, by: d.ctx.by,
      };
      d.touch(name);
    },
  }),
  operation({
    op: 'shared.change', about: 'Changes a shared value: `set` for where it is kept and when it is emptied, `fields` to add, `drop` to take away.', who: [...FIXERS, 'rules'],
    args: { name: text, set: settings.optional(), fields: z.record(z.string(), field).optional(), drop: list.optional() },
    example: { name: 'note_draft', set: { empty_on: ['sign_out', 'call_ok'] } },
    run(d, { name, set = {}, fields = {}, drop = [] }) {
      const value = find(d.model.shared, name, 'shared value');
      if (d.ctx.actor === 'rules' && (Object.keys(fields).length || drop.length || Object.keys(set).some((k) => !SETTINGS.includes(k)))) refuse('not_allowed', `You may set only ${SETTINGS.join(', ')} of a shared value.`);
      if (drop.length && d.ctx.add_only) refuse('add_only', 'Nothing is taken from a shared value while screens are built side by side.');
      if (Object.keys(set).length) d.change<SharedRecord>(name, value, set, { free: SETTINGS });
      for (const [key, f] of Object.entries(fields)) {
        const now = value.fields[key];
        if (now && Object.entries(f).every(([k, v]) => same(now[k as keyof typeof now], v))) { d.already(`${name} has the field ${key}`); continue; }
        if (now) { if (d.ctx.add_only) d.clash(`${name}.${key}`, now); d.bookFact(value.by, `${name}.${key}`); } else value.field_order.push(key);
        value.fields[key] = { ...full(f), ...(now ? { ...now, ...f } : {}) };
        d.touch(name);
      }
      for (const key of drop) {
        if (!(key in value.fields)) { d.already(`${name} has no field ${key}`); continue; }
        d.bookFact(value.by, `${name}.${key}`);
        delete value.fields[key];
        value.field_order = value.field_order.filter((k) => k !== key);
        d.dropped.set(`${name}.${key}`, d.index);
        d.touch(name);
      }
    },
  }),
  operation({
    op: 'shared.remove', about: 'Removes a shared value nothing reads or writes any more.', who: FIXERS, removes: true,
    args: { name: text }, example: { name: 'note_draft' },
    run(d, { name }) {
      const value = d.model.shared[name];
      if (!value) return d.already(`there is no shared value ${name}`);
      d.bookFact(value.by, `The shared value ${name}`);
      delete d.model.shared[name];
      d.retire(value.id, name);
    },
  }),
];
