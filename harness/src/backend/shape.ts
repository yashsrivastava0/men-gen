/** The database shape of an app, as plain sorted data: what the migrations have built so far, or what the model asks for. */
import type { AppModel, FieldRecord, FieldType } from '../contracts/index.ts';
import { HarnessError } from '../core/index.ts';
import { indexName, uniqueName } from './names.ts';

export interface DbColumn {
  type: FieldType;
  many: boolean;
  not_null: boolean;
  choices: string[]; // never narrowed by code: old rows may hold an old choice
  refers_to: string;
  retired: boolean; // no longer in the model; the column and its data stay until somebody says yes to a drop
}
export interface DbTable {
  columns: Record<string, DbColumn>;
  unique: Record<string, { fields: string[]; when: string }>; // by index name
  indexes: Record<string, string[]>; // by index name
  retired: boolean;
}
export interface DbShape { schema: 'agent5.db.v1'; tables: Record<string, DbTable> }
export interface ExtraIndex { thing: string; fields: string[]; why: string }

export const EMPTY_SHAPE: DbShape = { schema: 'agent5.db.v1', tables: {} };
export const isText = (c: { type: FieldType; many: boolean }): boolean => (c.type === 'text' || c.type === 'long_text') && !c.many;
export const isLink = (c: { type: FieldType; many: boolean }): boolean => c.type === 'reference' && c.many;
const byName = ([a]: [string, unknown], [b]: [string, unknown]): number => (a < b ? -1 : a > b ? 1 : 0);
export const sortedObject = <T>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(o).sort(byName));

export function shapeOf(model: AppModel, extra: ExtraIndex[] = []): DbShape {
  const tables: Record<string, DbTable> = {};
  for (const [thing, record] of Object.entries(model.things).sort(byName)) {
    const columns: Record<string, DbColumn> = {};
    for (const [name, field] of Object.entries(record.fields).sort(byName)) if (name !== 'id') columns[name] = columnOf(model, thing, name, field);
    const known = (fields: string[]): void => {
      for (const f of fields) {
        const column = f === 'id' ? null : columns[f];
        if (column === undefined || (column && column.many)) throw new HarnessError('bad_model', `${thing} cannot have a rule or an index on "${f}". Name a single field of ${thing}.`);
      }
    };
    const unique: DbTable['unique'] = {};
    for (const u of record.unique) {
      known(u.fields);
      unique[uniqueName(thing, u)] = { fields: u.fields, when: u.when ?? '' };
    }
    const indexes: DbTable['indexes'] = {};
    // the database looks a pointer up at every delete, and lists are filtered by it
    for (const [name, c] of Object.entries(columns)) if (c.type === 'reference' && !c.many) indexes[indexName(thing, [name])] = [name];
    for (const e of extra.filter((x) => x.thing === thing)) {
      known(e.fields);
      indexes[indexName(thing, e.fields)] = e.fields;
    }
    tables[thing] = { columns, unique: sortedObject(unique), indexes: sortedObject(indexes), retired: false };
  }
  for (const e of extra) if (!tables[e.thing]) throw new HarnessError('bad_model', `An index names the thing "${e.thing}", which is not in the app.`);
  return { schema: 'agent5.db.v1', tables };
}

function columnOf(model: AppModel, thing: string, name: string, f: FieldRecord): DbColumn {
  if (f.type === 'reference' && !Object.hasOwn(model.things, f.refers_to)) {
    throw new HarnessError('bad_model', `${thing}.${name} points to "${f.refers_to}", which is not a thing of the app.`);
  }
  return {
    type: f.type, many: f.many, not_null: f.required || f.many, choices: f.type === 'choice' ? [...new Set([...f.choices, ...(name === 'state' ? model.things[thing]!.states.map((s) => s.name) : [])])].sort() : [],
    refers_to: f.type === 'reference' ? f.refers_to : '', retired: false,
  };
}
