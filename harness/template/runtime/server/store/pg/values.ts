/** How one field is kept in the database and how it comes back as the contract's value (design 3.6, rows 9, 10). Checking is done by ../checks. */
import type { TableField, TableSpec } from '../../../contract';
import { StoreError } from '../contract';

export const isText = (f: TableField): boolean => (f.type === 'text' || f.type === 'long_text') && !f.many;
export const isLink = (f: TableField): boolean => f.type === 'reference' && f.many && f.refersTo !== '';
export const isJson = (f: TableField): boolean => f.many || f.type === 'place' || f.type === 'record' || f.type === 'other';

export const toDb = (field: TableField, value: unknown): unknown => (value !== null && isJson(field) ? JSON.stringify(value) : value);
/** Lists and records are read as their JSON text, numbers as their digits, so no driver can change them on the way. */
export function fromDb(field: TableField, value: unknown): unknown {
  if (value === null || value === undefined) return field.many ? [] : null;
  if (isJson(field)) return JSON.parse(String(value));
  if (field.type === 'whole_number' || field.type === 'money' || field.type === 'number') return Number(value);
  return value;
}
/** The type written after a parameter, so the database never guesses. */
export function castOf(field: TableField): string {
  if (isJson(field)) return 'jsonb';
  switch (field.type) {
    case 'whole_number': case 'money': return 'bigint';
    case 'number': return 'numeric';
    case 'yes_no': return 'boolean';
    case 'moment': return 'timestamptz';
    case 'date': return 'date';
    default: return 'text';
  }
}
export function fieldOf(spec: TableSpec, name: string): TableField {
  const field = Object.hasOwn(spec.fields, name) ? spec.fields[name] : undefined;
  if (field) return field;
  if (name === 'id') return { type: 'id', required: true, many: false, choices: [], refersTo: '' };
  throw new StoreError('unknown_field', `${spec.thing} has no field "${name}"`, spec.thing, [name]);
}
