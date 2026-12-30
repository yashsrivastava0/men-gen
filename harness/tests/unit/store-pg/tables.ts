/** Table facts to an app model and back, so the tests' tables are made by the same generator as an app's. */
import type { AppModel, FieldType } from '../../../src/contracts/index.ts';
import { field, modelOf, thing } from '../backend/model.ts';

export interface Field { type: FieldType; required: boolean; many: boolean; choices: string[]; refersTo: string }
export interface Table { thing: string; fields: Record<string, Field>; unique: { fields: string[]; when?: string }[]; onDelete: AppModel['things'][string]['on_delete']; states: string[]; startState: string }

export const tablesOf = (model: AppModel): Record<string, Table> => Object.fromEntries(Object.entries(model.things).map(([name, t]) => [name, {
  thing: name, unique: t.unique, onDelete: t.on_delete, states: [], startState: '',
  fields: Object.fromEntries(Object.entries(t.fields).map(([n, f]) => [n, { type: f.type, required: f.required, many: f.many, choices: f.choices, refersTo: f.refers_to }])),
}]));
export const modelFrom = (tables: Record<string, Table>): AppModel => modelOf(Object.fromEntries(Object.entries(tables).map(([name, t]) => [name, thing(
  Object.fromEntries(Object.entries(t.fields).map(([n, f]) => [n, field(f.type, { required: f.required, many: f.many, choices: f.choices, refers_to: f.refersTo })])),
  { unique: t.unique, on_delete: t.onDelete },
)])));
