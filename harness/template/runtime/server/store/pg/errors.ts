/** What the database refuses, in the words both stores use (../contract, StoreErrorCode). */
import { createHash } from 'node:crypto';
import type { TableSpec } from '../../../contract';
import { StoreError } from '../contract';
import { keyName, pgName } from './names';

/** The same name the harness gives the index in the migration (src/backend/names.ts). */
export function uniqueName(thing: string, u: { fields: string[]; when?: string }): string {
  return pgName(`${thing}__one_${u.fields.join('_')}${u.when ? `__${createHash('sha256').update(u.when).digest('hex').slice(0, 6)}` : ''}`);
}
interface DbError { code: string; constraint: string; table: string; column: string; message: string }
/** drizzle wraps what the database said; the code and the constraint are in the cause. */
export function databaseError(error: unknown): DbError | null {
  for (let e = error as { code?: unknown; cause?: unknown; constraint?: string; table?: string; column?: string; message?: string } | undefined; e; e = e.cause as typeof e) {
    if (typeof e.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code)) return { code: e.code, constraint: e.constraint ?? '', table: e.table ?? '', column: e.column ?? '', message: e.message ?? '' };
  }
  return null;
}
export function translator(tables: Record<string, TableSpec>): (error: unknown) => unknown {
  const unique = new Map(Object.values(tables).flatMap((t) => t.unique.map((u) => [uniqueName(t.thing, u), { thing: t.thing, fields: u.fields }] as const)));
  const points = new Map(Object.values(tables).flatMap((t) => Object.entries(t.fields).filter(([, f]) => f.type === 'reference').map(([name, f]) => [keyName(t.thing, name), { thing: t.thing, field: name, to: f.refersTo }] as const)));
  const byTable = new Map(Object.values(tables).map((t) => [pgName(t.thing), t.thing]));
  return (error) => {
    const db = error instanceof StoreError ? null : databaseError(error);
    if (!db) return error;
    if (db.code === '23505') {
      // on a server two writes of the same ID can meet; the call wrapper must hear that it was `_once` (design 3.6, row 8)
      const sameId = db.constraint.endsWith('_pkey') ? byTable.get(db.table) ?? '' : '';
      const rule = unique.get(db.constraint) ?? { thing: sameId, fields: ['id'] };
      return new StoreError('not_unique', `another ${rule.thing || 'row'} has the same ${rule.fields.join(' and ')}`, rule.thing, rule.fields);
    }
    if (db.code === '23503') {
      const p = points.get(db.constraint) ?? { thing: '', field: db.constraint, to: '' };
      return db.message.startsWith('update or delete')
        ? new StoreError('still_used', `a ${p.to} cannot go: a ${p.thing} still points at it with "${p.field}"`, p.to, [p.field])
        : new StoreError('reference', `a ${p.thing} points with "${p.field}" at a ${p.to} which does not exist`, p.thing, [p.field]);
    }
    if (db.code === '23502') return new StoreError('missing', `${db.column} must have a value`, '', [db.column]);
    if (db.code === '23514') return new StoreError('unknown_choice', `the database does not know this choice (${db.constraint}). A migration is missing`);
    if (db.code === '25006') return new StoreError('read_only', 'this call only reads; it cannot change anything');
    return error;
  };
}
