/** call.add, call.change, call.remove: what the app asks its server. */
import { z } from 'zod';
import type { CallField, CallRecord } from '../../contracts/index.ts';
import { samePath } from '../check.ts';
import { callError, callField, callRecord } from '../schema-records.ts';
import { ASKERS, FIXERS, find, list, operation, refuse, same, text, type Draft, type Operation } from './draft.ts';
import { sendTyped } from './element.ts';

const STORE_FACTS = ['repeat', 'key_field', 'time_limit_ms', 'refresh_ms'];
const field = callField.partial().extend({ type: callField.shape.type }).strict();
const fields = z.record(z.string(), field);
const errors = z.record(z.string(), callError);
const settings = callRecord.omit({ id: true, in: true, in_order: true, out: true, out_order: true, errors: true, by: true }).partial().strict();
const full = (f: z.infer<typeof field>): CallField => ({ book_type: f.type, required: false, many: false, ref: '', of: '', means: '', with_error: '', choices: [], ...f });

type Fields = Record<string, z.infer<typeof field>>;
/** A whole entry (`record` with the `ref` of its thing) names the fields it holds, as a call of a book does; given parts stay as they are. */
function withParts(d: Draft, fieldsOf: Fields): Fields {
  const out: Fields = {};
  for (const [key, f] of Object.entries(fieldsOf)) {
    out[key] = f;
    const name = f.type === 'record' ? (f.ref ?? '').replace(/\.id$/, '') : '';
    const thing = Object.hasOwn(d.model.things, name) ? d.model.things[name]! : null;
    if (!thing || Object.keys(fieldsOf).some((k) => k.startsWith(`${key}.`))) continue;
    out[key] = { book_type: name, ...f, ref: `${name}.id` };
    const parts = { id: { type: 'id' as const, required: true, many: false, choices: [] }, ...thing.fields };
    for (const [part, p] of Object.entries(parts)) out[`${key}.${part}`] = { type: p.type, required: p.required || p.many, many: p.many, choices: p.choices, ref: `${name}.${part}`, of: key };
  }
  return out;
}

function addressFree(d: Draft, name: string, call: CallRecord): void {
  const other = Object.entries(d.model.calls).find(([n, c]) => n !== name && c.method === call.method && samePath(c.path) === samePath(call.path));
  if (other) refuse('clash', `${call.method} ${call.path} is already the call ${other[0]}: ${other[1].does} Use it, or take another path.`);
}
/** new inputs, outputs and errors are added; one that exists must stay the same unless the user asked */
function mergeFields(d: Draft, name: string, call: CallRecord, side: 'in' | 'out', more: Record<string, z.infer<typeof field>>): void {
  for (const [key, value] of Object.entries(side === 'out' ? withParts(d, more) : more)) {
    const now = call[side][key];
    if (now && Object.entries(value).every(([k, v]) => same(now[k as keyof CallField], v))) { d.already(`${name} has ${side}.${key}`); continue; }
    if (now) {
      if (d.ctx.add_only) d.clash(`${name}.${side}.${key}`, now);
      d.bookFact(call.by, `${side}.${key} of ${name}`);
      call[side][key] = { ...now, ...value };
    } else {
      if (side === 'in' && value.required && d.ctx.add_only) refuse('add_only', `${name} cannot get the required input ${key} while screens are built side by side: finished screens do not send it. Make it optional.`);
      call[side][key] = full(value);
      call[side === 'in' ? 'in_order' : 'out_order'].push(key);
    }
    d.touch(name);
  }
}

export const callOps: Operation[] = [
  operation({
    op: 'call.add', about: 'Adds a server call: its signature and errors. Whole entries are `record` with the `ref` of their thing; a `reference` is an ID alone. The handler is written after it.', who: ASKERS,
    args: {
      name: text.min(1), id: text.optional(), method: callRecord.shape.method, path: callRecord.shape.path, does: text.min(1),
      in: fields.optional(), out: fields.optional(), errors: errors.optional(), set: settings.omit({ method: true, path: true, does: true }).optional(),
    },
    example: { name: 'listNotes', method: 'GET', path: '/notes', does: 'All notes, newest first.', out: { notes: { type: 'record', ref: 'Note.id', many: true, required: true } }, errors: { signed_out: { status: 401, when: 'nobody is signed in' } } },
    run(d, { name, id, method, path, does, in: ins = {}, out: given = {}, errors: errs = {}, set = {} }) {
      const out = withParts(d, given);
      const now = d.model.calls[name];
      if (now) {
        if (now.method === method && samePath(now.path) === samePath(path) && same(Object.keys(ins).sort(), Object.keys(now.in).sort()) && same(Object.keys(out).sort(), Object.keys(now.out).sort())) return d.already(`the call ${name} exists`);
        d.clash(`The call ${name}`, { method: now.method, path: now.path, in: now.in_order, out: now.out_order });
      }
      const area = path.split('/').find((p) => p && !p.startsWith('{')) ?? 'other';
      const record: CallRecord = {
        id: d.givenId(id, 'OP-H'), method, path, area: area.toLowerCase().replace(/[^a-z0-9]+/g, '_'), does, sign_in: true, who: [], whose: '',
        in: Object.fromEntries(Object.entries(ins).map(([k, f]) => [k, full(f)])), in_order: Object.keys(ins),
        out: Object.fromEntries(Object.entries(out).map(([k, f]) => [k, full(f)])), out_order: Object.keys(out), errors: errs,
        reloads: [], screens: [], second_call: '', all_or_nothing: '', paging: '', live: false, live_text: '', writes: method !== 'GET',
        repeat: method === 'DELETE' ? 'delete' : 'none', key_field: '', time_limit_ms: 15_000, refresh_ms: 0, ...set, by: d.ctx.by,
      };
      addressFree(d, name, record);
      d.model.calls[name] = record;
      d.touch(name);
    },
  }),
  operation({
    op: 'call.change', about: 'Changes a call: `set` for its values and store facts, `in`, `out`, `errors` to add, `drop` to take away ("out.title").',
    who: ['editor', 'shared-fixer', 'rules', 'request', 'code'],
    args: { call: text, set: settings.optional(), in: fields.optional(), out: fields.optional(), errors: errors.optional(), drop: list.optional() },
    example: { call: 'listNotes', out: { total: { type: 'whole_number' } }, set: { time_limit_ms: 8000 } },
    run(d, { call: name, set = {}, in: ins = {}, out = {}, errors: errs = {}, drop = [] }) {
      const call = find(d.model.calls, name, 'call');
      const grows = Object.keys({ ...ins, ...out, ...errs }).length > 0;
      if (d.ctx.actor === 'rules' && (grows || drop.length || Object.keys(set).some((k) => !STORE_FACTS.includes(k)))) refuse('not_allowed', `You may set only the store facts of a call: ${STORE_FACTS.join(', ')}.`);
      if (d.ctx.actor === 'request' && (Object.keys(set).length || drop.length)) refuse('not_allowed', 'A request may only add inputs, outputs and errors to a call.');
      if (drop.length && d.ctx.add_only) refuse('add_only', 'Nothing is taken from a call while screens are built side by side.');
      if (Object.keys(set).length) d.change(name, call, set, { free: STORE_FACTS, fixed: ['method', 'path', 'sign_in', 'area'] });
      if (set.path || set.method) addressFree(d, name, call);
      mergeFields(d, name, call, 'in', ins);
      for (const field of Object.keys(ins)) sendTyped(d, Object.values(d.model.screens).filter((s) => Object.values(s.actions).some((a) => a.call === name)), field);
      mergeFields(d, name, call, 'out', out);
      for (const [code, error] of Object.entries(errs)) {
        if (same(call.errors[code], error)) { d.already(`${name} has the error ${code}`); continue; }
        if (call.errors[code]) { if (d.ctx.add_only) d.clash(`The error ${code} of ${name}`, call.errors[code]); d.bookFact(call.by, `The error ${code} of ${name}`); }
        call.errors[code] = error;
        d.touch(name);
      }
      for (const item of drop) {
        const [side = '', ...rest] = item.split('.');
        const key = rest.join('.');
        if (side !== 'in' && side !== 'out' && side !== 'errors') refuse('bad_args', `\`drop\` takes "in.<name>", "out.<name>" or "errors.<code>", not "${item}".`);
        if (!(key in call[side])) { d.already(`${name} has no ${item}`); continue; }
        d.bookFact(call.by, `${item} of ${name}`);
        delete call[side][key];
        if (side !== 'errors') call[`${side}_order`] = call[`${side}_order`].filter((k) => k !== key);
        d.dropped.set(`${name}.${key}`, d.index);
        d.touch(name);
      }
    },
  }),
  operation({
    op: 'call.remove', about: 'Removes a call that no button, part or rule uses any more.', who: FIXERS, removes: true,
    args: { call: text }, example: { call: 'listNotes' },
    run(d, { call: name }) {
      const call = d.model.calls[name];
      if (!call) return d.already(`there is no call ${name}`);
      d.bookFact(call.by, `The call ${name}`);
      delete d.model.calls[name];
      for (const other of Object.values(d.model.calls)) other.reloads = other.reloads.filter((r) => r !== name);
      d.retire(call.id, name);
    },
  }),
];
