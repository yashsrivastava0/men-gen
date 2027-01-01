/** The checks both stores share (design 3.6): fields, types, choices, defaults, unique, order, filters, cursors, deleting. */
import type { TableField, TableSpec } from '../../contract';
import { newId } from '../ids';
import { isDate, isTime, normalMoment } from '../times';
import type { Dump, ListOptions, Row, Test, Tx } from './contract';
import { StoreError } from './contract';

type Tables = Record<string, TableSpec>;
type AnyTest = Test<unknown>;
const TEXTS = new Set(['id', 'text', 'long_text', 'reference', 'picture', 'file']);

export function specOf(tables: Tables, thing: string): TableSpec {
  const spec = Object.hasOwn(tables, thing) ? tables[thing] : undefined;
  if (!spec) throw new StoreError('unknown_thing', `there is no thing "${thing}". Use one of the names in @generated/tables`, thing);
  return spec;
}

/** Equal for uniqueness: same letters whatever the case, spaces around, or how an accent is stored. */
export const foldSame = (text: string): string => text.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
/** The sort key: letters without accents first, the exact text after it. Compare it by code point (Postgres: COLLATE "C"). */
export const foldOrder = (text: string): string => `${foldSame(text).normalize('NFD').replace(/\p{M}/gu, '')}\u0001${foldSame(text)}`;
export function byCodePoint(a: string, b: string): number {
  const x = [...a], y = [...b];
  for (let i = 0; i < x.length && i < y.length; i++) {
    const d = x[i]!.codePointAt(0)! - y[i]!.codePointAt(0)!;
    if (d) return d;
  }
  return x.length - y.length;
}

/** The values a choice field takes; none: any text. */
const choicesOf = (spec: TableSpec, name: string, field: TableField): string[] =>
  field.type !== 'choice' ? [] : name === 'state' && spec.states.length ? spec.states : field.choices;

/**
 * The row without the choices this version does not have (a newer version added them). A list loses them; one value
 * becomes the start state the book gives, or nothing where none is required. Any other required value is never guessed
 * (a role would give rights): it stays, and what saves the row refuses it. `forCheck`: the row is only checked, never
 * saved, so any choice will do. `out` names them `thing.field=value`, `filled` counts the stand-ins. `only`: take out no
 * others.
 */
export function inChoices(spec: TableSpec, row: Record<string, unknown>, only?: Set<string>, forCheck = false): { row: Record<string, unknown>; out: string[]; filled: number } {
  const fit = { ...row }, out: string[] = [];
  let filled = 0;
  for (const [name, field] of Object.entries(spec.fields)) {
    const choices = choicesOf(spec, name, field), value = row[name];
    if (!choices.length || value === null || value === undefined) continue;
    const strange = (v: unknown): boolean => typeof v === 'string' && !choices.includes(v) && (!only || only.has(`${spec.thing}.${name}=${v}`));
    const found = [value].flat().filter(strange);
    if (!found.length) continue;
    out.push(...found.map((v) => `${spec.thing}.${name}=${String(v)}`));
    if (field.many) { fit[name] = [value].flat().filter((v) => !strange(v)); continue; }
    const start = name === 'state' ? spec.startState : null;
    if (start) { fit[name] = start; filled++; }
    else if (!field.required) fit[name] = null;
    else if (forCheck) fit[name] = choices[0];
  }
  return { row: fit, out, filled };
}

/** What the data holds that this version does not know: names of things, and `thing.field=value` for choices. */
export function unknownIn(tables: Tables, dump: Dump): string[] {
  const found = Object.entries(dump).flatMap(([thing, rows]) => {
    if (thing.startsWith('_')) return [];
    const spec = Object.hasOwn(tables, thing) ? tables[thing]! : null;
    return spec ? rows.flatMap((row) => inChoices(spec, row).out) : [thing];
  });
  return [...new Set(found)];
}

function one(field: TableField, value: unknown): unknown {
  if (TEXTS.has(field.type)) return typeof value === 'string' && value.isWellFormed() && !value.includes('\0') ? value : undefined;
  if (field.type === 'whole_number' || field.type === 'money') return Number.isSafeInteger(value) ? value : undefined;
  if (field.type === 'number') return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  if (field.type === 'yes_no') return typeof value === 'boolean' ? value : undefined;
  if (field.type === 'choice') return typeof value === 'string' ? value : undefined;
  if (field.type === 'date') return typeof value === 'string' && isDate(value) ? value : undefined;
  if (field.type === 'moment') return typeof value === 'string' ? normalMoment(value) ?? undefined : undefined;
  if (field.type === 'time') return typeof value === 'string' && isTime(value) ? value : undefined;
  return structuredClone(value); // place, record, other: any plain value
}

/** Checks the named fields and gives them back in their one stored form. */
export function checkValues(spec: TableSpec, values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) continue;
    const field = Object.hasOwn(spec.fields, name) ? spec.fields[name] : undefined;
    if (!field) throw new StoreError('unknown_field', `${spec.thing} has no field "${name}"`, spec.thing, [name]);
    if (value === null) {
      if (field.required && !field.many) throw new StoreError('missing', `${spec.thing}.${name} must have a value`, spec.thing, [name]);
      out[name] = field.many ? [] : null;
      continue;
    }
    const list = field.many ? value : [value];
    if (!Array.isArray(list)) throw new StoreError('wrong_type', `${spec.thing}.${name} is a list`, spec.thing, [name]);
    const good = list.map((item) => {
      const v = one(field, item);
      if (v === undefined) throw new StoreError('wrong_type', `${spec.thing}.${name} takes ${field.type}, not ${typeof item === 'string' ? 'this text' : typeof item}`, spec.thing, [name]);
      const choices = choicesOf(spec, name, field);
      if (choices.length && !choices.includes(v as string)) throw new StoreError('unknown_choice', `${spec.thing}.${name} has no choice "${v}". Use one of: ${choices.join(', ')}`, spec.thing, [name]);
      return v;
    });
    out[name] = field.many ? good : good[0];
  }
  return out;
}

export function newRow(spec: TableSpec, values: Record<string, unknown>): Row {
  const given = checkValues(spec, values);
  const row: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(spec.fields)) {
    if (given[name] !== undefined) row[name] = given[name];
    else if (name === 'id') row[name] = newId(spec.thing.replace(/^_/, '').toLowerCase());
    else if (field.many) row[name] = [];
    else if (name === 'state' && spec.startState) row[name] = spec.startState;
    else if (field.required) throw new StoreError('missing', `${spec.thing}.${name} must have a value`, spec.thing, [name]);
    else row[name] = null;
  }
  if (!row.id) throw new StoreError('missing', `${spec.thing}.id must not be empty`, spec.thing, ['id']);
  return row as Row;
}

/** Stored row to returned row: a copy with every known field; fields of a newer version stay in the store. */
export function visible(spec: TableSpec, stored: Row): Row {
  const out: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(spec.fields)) out[name] = structuredClone(stored[name] ?? (field.many ? [] : null));
  return out as Row;
}

const parseWhen = (when: string): [string, string] => { const at = when.indexOf('='); return [when.slice(0, at).trim(), when.slice(at + 1).trim()]; };
/** The key of each unique rule this row falls under; a row with an empty field falls under none. */
export function uniqueKeys(spec: TableSpec, row: Row): { rule: number; fields: string[]; key: string }[] {
  return spec.unique.flatMap((rule, i) => {
    if (rule.when) { const [name, value] = parseWhen(rule.when); if (String(row[name]) !== value) return []; }
    const parts = rule.fields.map((name) => {
      const v = row[name], type = spec.fields[name]?.type;
      return typeof v === 'string' && (type === 'text' || type === 'long_text') ? foldSame(v) : v;
    });
    return parts.some((p) => p === null || p === undefined) ? [] : [{ rule: i, fields: rule.fields, key: JSON.stringify(parts) }];
  });
}

export function referencesOf(spec: TableSpec, row: Row): { field: string; to: string; id: string }[] {
  return Object.entries(spec.fields).flatMap(([field, f]) => {
    if (f.type !== 'reference' || !f.refersTo) return [];
    const v = row[field];
    return (Array.isArray(v) ? v : v ? [v] : []).map((id) => ({ field, to: f.refersTo, id: String(id) }));
  });
}

/**
 * What a removed row does to the rows that point at it. `delete-too`: they go too when the pointing field is required, else
 * it is cleared. `clear`: it is cleared. `refuse`, `unknown`: checked at commit. `state`: such rows are kept, change the state.
 */
export async function removeWithRules(tables: Tables, tx: Tx, thing: string, id: string, drop: () => Promise<boolean>): Promise<boolean> {
  const rule = specOf(tables, thing).onDelete;
  if (rule === 'state' && (await tx.get(thing, id))) throw new StoreError('still_used', `a ${thing} is kept. Change its state instead of removing it`, thing, ['state']);
  if (!(await drop())) return false;
  if (rule !== 'delete-too' && rule !== 'clear') return true;
  for (const [other, spec] of Object.entries(tables)) {
    for (const [name, field] of Object.entries(spec.fields)) {
      if (field.type !== 'reference' || field.refersTo !== thing) continue;
      const { rows } = await tx.list(other, { where: { [name]: field.many ? { has: id } : id } as never });
      for (const row of rows) {
        if (field.many) await tx.change(other, row.id, { [name]: (row[name] as string[]).filter((x) => x !== id) });
        else if (!field.required) await tx.change(other, row.id, { [name]: null });
        else if (rule === 'delete-too') await tx.remove(other, row.id);
      }
    }
  }
  return true;
}

function compare(field: TableField | undefined, a: unknown, b: unknown): number {
  if (typeof a === 'string' && typeof b === 'string') return field?.type === 'text' || field?.type === 'long_text' ? byCodePoint(foldOrder(a), foldOrder(b)) : byCodePoint(a, b);
  return a === b ? 0 : (a as number) < (b as number) ? -1 : 1;
}
const isTest = (v: unknown): v is AnyTest => typeof v === 'object' && v !== null && !Array.isArray(v);

export function matches(spec: TableSpec, row: Row, where: Record<string, unknown> = {}): boolean {
  return Object.entries(where).every(([name, want]) => {
    const field = spec.fields[name];
    if (!field) throw new StoreError('unknown_field', `${spec.thing} has no field "${name}"`, spec.thing, [name]);
    if (want === undefined) throw new StoreError('wrong_type', `the filter on ${spec.thing}.${name} has no value. Use null for "has none"`, spec.thing, [name]);
    const have = row[name] ?? null;
    if (!isTest(want)) return JSON.stringify(have) === JSON.stringify(want);
    const t = want, there = have !== null;
    return (t.in === undefined || t.in.includes(have)) && (t.not === undefined || have !== t.not)
      && (t.gt === undefined || (there && compare(field, have, t.gt) > 0)) && (t.gte === undefined || (there && compare(field, have, t.gte) >= 0))
      && (t.lt === undefined || (there && compare(field, have, t.lt) < 0)) && (t.lte === undefined || (there && compare(field, have, t.lte) <= 0))
      && (t.has === undefined || (Array.isArray(have) && have.includes(t.has)))
      && (t.same === undefined || (typeof have === 'string' && foldSame(have) === foldSame(t.same)))
      && (t.contains === undefined || (typeof have === 'string' && foldSame(have).includes(foldSame(t.contains))));
  });
}

export interface OrderPart { name: string; down: boolean; field: TableField }
export function orderOf(spec: TableSpec, order: readonly string[] = []): OrderPart[] {
  const parts = order.map((o) => {
    const name = o.replace(/^-/, ''), field = spec.fields[name];
    if (!field) throw new StoreError('unknown_field', `${spec.thing} has no field "${name}"`, spec.thing, [name]);
    return { name, down: o.startsWith('-'), field };
  });
  return parts.some((p) => p.name === 'id') ? parts : [...parts, { name: 'id', down: false, field: spec.fields.id! }];
}
/** Missing values last both ways, ties by ID. `b` may be the values of a cursor. */
export function compareRows(parts: OrderPart[], a: Record<string, unknown>, b: Record<string, unknown>): number {
  for (const p of parts) {
    const x = a[p.name] ?? null, y = b[p.name] ?? null;
    if (x === null || y === null) { if (x !== y) return x === null ? 1 : -1; continue; }
    const d = compare(p.field, x, y);
    if (d) return p.down ? -d : d;
  }
  return 0;
}

const questionOf = (thing: string, o: ListOptions<Row>): string => JSON.stringify([thing, o.where ?? {}, o.order ?? []]);
/** A cursor holds the sort values and ID of the last row, never an offset. */
export function makeCursor(thing: string, options: ListOptions<Row>, parts: OrderPart[], last: Row): string {
  return Buffer.from(JSON.stringify([questionOf(thing, options), Object.fromEntries(parts.map((p) => [p.name, last[p.name] ?? null]))])).toString('base64url');
}
export function readCursor(thing: string, options: ListOptions<Row>): Record<string, unknown> | null {
  if (!options.after) return null;
  try {
    const [question, values] = JSON.parse(Buffer.from(options.after, 'base64url').toString('utf8')) as [string, Record<string, unknown>];
    if (question === questionOf(thing, options)) return values;
  } catch { /* not a cursor of ours: the same answer as below */ }
  throw new StoreError('bad_cursor', 'this place in the list belongs to another list, filter or order. Start again without `after`', thing, ['after']);
}
