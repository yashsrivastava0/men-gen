/**
 * Names in the database. A thing and a field keep their own name, always quoted, so the book, the model and the
 * database say the same word. Postgres cuts names at 63 bytes without a word, so long ones are shortened here.
 * The harness has the same function in src/backend/names.ts; a test compares them.
 */
import { createHash } from 'node:crypto';

export function pgName(name: string): string {
  if (Buffer.byteLength(name) <= 63) return name;
  const tail = createHash('sha256').update(name).digest('hex').slice(0, 10);
  let head = name;
  while (Buffer.byteLength(head) > 52) head = Array.from(head).slice(0, -1).join('');
  return `${head}_${tail}`;
}
export const foldName = (field: string): string => pgName(`${field}__key`);
export const linkName = (thing: string, field: string): string => pgName(`${thing}__${field}`);
export const keyName = (thing: string, field: string): string => pgName(`${thing}__${field}_points`);
