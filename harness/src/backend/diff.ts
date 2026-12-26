/**
 * From the shape the database has to the shape the model wants. Changes add. A removed field or thing keeps its data
 * and is only set aside; a rename or a drop needs a named operation, and a drop of user rows needs a yes (design 8.5, 3.8).
 */
import type { ModelOp } from '../contracts/index.ts';
import { checkName, foldName, id, keyName, linkName, pgName } from './names.ts';
import { isLink, isText, sortedObject, type DbColumn, type DbShape, type DbTable } from './shape.ts';
import { addColumn, columnRules, createIndex, createTable, createUnique } from './sql.ts';

export interface DiffOptions {
  ops?: ModelOp[];
  /** named by the change: { thing, from, to } */
  renames?: { thing: string; from: string; to: string }[];
  /** "Task.minutes" or "Task": what the user agreed to delete for good */
  drops?: string[];
  yes?: string[];
  /** rows of the user that hold a value, by "Task.minutes" or "Task"; not given means not known, so ask */
  userRows?: Record<string, number>;
}
export interface Diff { sql: string[]; shape: DbShape; notes: string[]; asks: string[]; refused: string[] }

export function diffShapes(before: DbShape, wanted: DbShape, o: DiffOptions = {}): Diff {
  const shape = structuredClone(before);
  const d: Diff = { sql: [], shape, notes: [], asks: [], refused: [] };
  const later: string[] = []; // pointers and indexes come after every table and column exists
  const at = (thing: string): string => id(pgName(thing));

  const mayDrop = (what: string): boolean => {
    const [thing, field] = what.split('.') as [string, string | undefined];
    const named = (o.ops ?? []).some((op) => (field ? op.op === 'field.remove' && op['thing'] === thing && nameIn(op['field']) === field : op.op === 'thing.remove' && nameIn(op['thing'] ?? op['name']) === thing));
    if (!named) { d.refused.push(`${what} may only be deleted by the change that removes it.`); return false; }
    if (o.yes?.includes(what) || o.userRows?.[what] === 0) return true;
    d.asks.push(`Delete ${what} for good? ${o.userRows?.[what] === undefined ? 'It may hold' : `${o.userRows[what]} rows hold`} something the user entered.`);
    return false;
  };

  for (const r of o.renames ?? []) rename(shape.tables[r.thing], r, wanted, d);

  for (const [thing, want] of Object.entries(wanted.tables)) {
    const have = shape.tables[thing];
    if (!have) {
      d.sql.push(...createTable(thing, want));
      for (const [name, c] of Object.entries(want.columns)) later.push(...columnRules(thing, name, c));
      for (const [name, u] of Object.entries(want.unique)) later.push(createUnique(name, thing, u, want));
      for (const [name, fields] of Object.entries(want.indexes)) later.push(createIndex(name, thing, fields, want));
      shape.tables[thing] = structuredClone(want);
      continue;
    }
    if (have.retired) { have.retired = false; d.notes.push(`${thing} is used again, with the data it had.`); }
    for (const [name, c] of Object.entries(want.columns)) changeColumn(thing, name, have, c, d, later);
    for (const [name, c] of Object.entries(have.columns)) if (!want.columns[name] && !c.retired) retire(thing, name, have, d);
    for (const [name, u] of Object.entries(want.unique)) {
      if (have.unique[name]) continue;
      later.push(createUnique(name, thing, u, want));
      d.notes.push(`${thing} now allows one row for each ${u.fields.join(' and ')}. If saved rows break this, the change stops and the data stays.`);
      have.unique[name] = structuredClone(u);
    }
    for (const name of Object.keys(have.unique)) if (!want.unique[name]) { d.sql.push(`DROP INDEX ${id(name)};`); delete have.unique[name]; }
    for (const [name, fields] of Object.entries(want.indexes)) if (!have.indexes[name]) { later.push(createIndex(name, thing, fields, want)); have.indexes[name] = fields; }
    for (const name of Object.keys(have.indexes)) if (!want.indexes[name]) { d.sql.push(`DROP INDEX ${id(name)};`); delete have.indexes[name]; }
  }
  for (const [thing, t] of Object.entries(shape.tables)) {
    if (wanted.tables[thing] || t.retired) continue;
    for (const name of Object.keys(t.columns)) if (!t.columns[name]!.retired) retire(thing, name, t, d);
    t.retired = true;
    d.notes.push(`${thing} is no longer in the app. Its rows stay in the database.`);
  }
  for (const what of o.drops ?? []) {
    const [thing, field] = what.split('.') as [string, string | undefined];
    const t = shape.tables[thing];
    const c = field ? t?.columns[field] : undefined;
    if (!t || (field ? !c?.retired : !t.retired)) { d.refused.push(`${what} is still used by the app, so it is not deleted.`); continue; }
    if (!mayDrop(what)) continue;
    if (!field) {
      for (const [name, column] of Object.entries(t.columns)) if (isLink(column)) d.sql.push(`DROP TABLE ${id(linkName(thing, name))};`);
      d.sql.push(`DROP TABLE ${at(thing)};`);
      delete shape.tables[thing];
    } else {
      if (isLink(c!)) d.sql.push(`DROP TABLE ${id(linkName(thing, field))};`);
      else d.sql.push(`ALTER TABLE ${at(thing)} DROP COLUMN ${id(pgName(field))};`, ...(isText(c!) ? [`ALTER TABLE ${at(thing)} DROP COLUMN ${id(foldName(field))};`] : []));
      delete t.columns[field];
    }
  }
  d.sql.push(...later);
  for (const t of Object.values(shape.tables)) { t.columns = sortedObject(t.columns); t.unique = sortedObject(t.unique); t.indexes = sortedObject(t.indexes); }
  shape.tables = sortedObject(shape.tables);
  return d;
}

const nameIn = (value: unknown): string => (typeof value === 'string' ? value : String((value as { name?: unknown } | null)?.name ?? ''));

function changeColumn(thing: string, name: string, have: DbTable, want: DbColumn, d: Diff, later: string[]): void {
  const table = id(pgName(thing));
  const old = have.columns[name];
  if (!old) {
    // old rows have no value: the database allows that, the store still asks new rows for one
    const c = { ...want, not_null: want.many };
    if (want.not_null && !want.many) d.notes.push(`${thing}.${name} is needed for new rows; rows from before have no value until an upgrade step fills it.`);
    d.sql.push(...addColumn(thing, name, c));
    later.push(...columnRules(thing, name, c));
    have.columns[name] = c;
    return;
  }
  const sameType = old.type === want.type && old.many === want.many && old.refers_to === want.refers_to;
  const wider = !old.many && !want.many && (`${old.type}>${want.type}` === 'whole_number>number' || (isText(old) && isText(want)));
  if (!sameType && !wider) {
    d.refused.push(`${thing}.${name} cannot turn from ${old.many ? 'a list of ' : ''}${old.type} into ${want.many ? 'a list of ' : ''}${want.type} without losing data. Add a new field and fill it in an upgrade step.`);
    return;
  }
  if (!sameType && want.type === 'number') d.sql.push(`ALTER TABLE ${table} ALTER COLUMN ${id(pgName(name))} TYPE numeric;`);
  old.type = want.type;
  if (old.retired) { old.retired = false; if (want.type === 'reference') later.push(...pointer(thing, name, old)); d.notes.push(`${thing}.${name} is used again, with the values it had.`); }
  if (old.not_null && !want.not_null) { d.sql.push(`ALTER TABLE ${table} ALTER COLUMN ${id(pgName(name))} DROP NOT NULL;`); old.not_null = false; }
  const added = want.choices.filter((c) => !old.choices.includes(c));
  if (added.length) {
    if (old.choices.length) d.sql.push(`ALTER TABLE ${table} DROP CONSTRAINT ${id(checkName(thing, name))};`);
    old.choices = [...old.choices, ...added].sort();
    later.push(...columnRules(thing, name, old));
  }
}

const pointer = (thing: string, name: string, c: DbColumn): string[] =>
  isLink(c) ? [`ALTER TABLE ${id(linkName(thing, name))} ADD CONSTRAINT ${id(keyName(thing, name))} FOREIGN KEY ("to") REFERENCES ${id(pgName(c.refers_to))} ("id") DEFERRABLE INITIALLY DEFERRED;`] : columnRules(thing, name, c);

/** A field that left the model must not stand in the way of new rows or of deleting what it points to. */
function retire(thing: string, name: string, t: DbTable, d: Diff): void {
  const c = t.columns[name]!;
  const table = id(pgName(thing));
  if (c.type === 'reference') d.sql.push(`ALTER TABLE ${isLink(c) ? id(linkName(thing, name)) : table} DROP CONSTRAINT ${id(keyName(thing, name))};`);
  if (c.not_null && !isLink(c)) d.sql.push(`ALTER TABLE ${table} ALTER COLUMN ${id(pgName(name))} DROP NOT NULL;`);
  for (const [index, u] of Object.entries(t.unique)) if (u.fields.includes(name)) { d.sql.push(`DROP INDEX ${id(index)};`); delete t.unique[index]; }
  for (const [index, fields] of Object.entries(t.indexes)) if (fields.includes(name)) { d.sql.push(`DROP INDEX ${id(index)};`); delete t.indexes[index]; }
  c.not_null = false;
  c.retired = true;
  d.notes.push(`${thing}.${name} is no longer in the app. Its values stay in the database.`);
}

function rename(t: DbTable | undefined, r: { thing: string; from: string; to: string }, wanted: DbShape, d: Diff): void {
  const c = t?.columns[r.from];
  if (!t || !c || t.columns[r.to] || !wanted.tables[r.thing]?.columns[r.to]) { d.refused.push(`${r.thing}.${r.from} cannot be renamed to ${r.to}: the old field must be there and the new name must be free.`); return; }
  const table = id(pgName(r.thing));
  if (isLink(c)) d.sql.push(`ALTER TABLE ${id(linkName(r.thing, r.from))} RENAME TO ${id(linkName(r.thing, r.to))};`, `ALTER TABLE ${id(linkName(r.thing, r.to))} RENAME CONSTRAINT ${id(keyName(r.thing, r.from))} TO ${id(keyName(r.thing, r.to))};`);
  else {
    d.sql.push(`ALTER TABLE ${table} RENAME COLUMN ${id(pgName(r.from))} TO ${id(pgName(r.to))};`);
    if (isText(c)) d.sql.push(`ALTER TABLE ${table} RENAME COLUMN ${id(foldName(r.from))} TO ${id(foldName(r.to))};`);
    if (c.type === 'reference') d.sql.push(`ALTER TABLE ${table} RENAME CONSTRAINT ${id(keyName(r.thing, r.from))} TO ${id(keyName(r.thing, r.to))};`);
    if (c.type === 'choice' && c.choices.length) d.sql.push(`ALTER TABLE ${table} RENAME CONSTRAINT ${id(checkName(r.thing, r.from))} TO ${id(checkName(r.thing, r.to))};`);
  }
  // indexes carry the field's name: drop them here, the comparison makes the new ones
  for (const [index, u] of Object.entries(t.unique)) if (u.fields.includes(r.from)) { d.sql.push(`DROP INDEX ${id(index)};`); delete t.unique[index]; }
  for (const [index, fields] of Object.entries(t.indexes)) if (fields.includes(r.from)) { d.sql.push(`DROP INDEX ${id(index)};`); delete t.indexes[index]; }
  t.columns[r.to] = c;
  delete t.columns[r.from];
}
