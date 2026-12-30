/** Names in the database. The app's store has the same functions in runtime/server/store/pg/names.ts and open.ts; a test compares them. */
import { sha256 } from '../core/index.ts';

/** A thing and a field keep their own name, always quoted. Postgres cuts names at 63 bytes without a word, so long ones are shortened here. */
export function pgName(name: string): string {
  if (Buffer.byteLength(name) <= 63) return name;
  let head = name;
  while (Buffer.byteLength(head) > 52) head = Array.from(head).slice(0, -1).join('');
  return `${head}_${sha256(name).slice(0, 10)}`;
}
export const foldName = (field: string): string => pgName(`${field}__key`);
export const linkName = (thing: string, field: string): string => pgName(`${thing}__${field}`);
export const uniqueName = (thing: string, u: { fields: string[]; when?: string }): string =>
  pgName(`${thing}__one_${u.fields.join('_')}${u.when ? `__${sha256(u.when).slice(0, 6)}` : ''}`);
export const indexName = (thing: string, fields: string[]): string => pgName(`${thing}__by_${fields.join('_')}`);
export const checkName = (thing: string, field: string): string => pgName(`${thing}__${field}_known`);
export const keyName = (thing: string, field: string): string => pgName(`${thing}__${field}_points`);

export const id = (name: string): string => `"${name.replaceAll('"', '""')}"`;
export const text = (value: string): string => `'${value.replaceAll("'", "''")}'`;
