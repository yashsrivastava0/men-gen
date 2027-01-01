/** What every store promises (design 3.6). The memory store and the database store both pass store/conformance.ts. */
import type { TableField, TableSpec } from '../../contract';

export type Row = { id: string } & Record<string, unknown>;
/** Rows by table name, the server's own tables (`_…`) too. */
export type Dump = Record<string, Row[]>;
type Key<T> = keyof T & string;
type Any = Record<string, Row>;

/** A plain value means equal; null means "has no value". `same` and `contains` ignore case, spaces around and accents' form. */
export interface Test<V> { in?: V[]; not?: V | null; gt?: V; gte?: V; lt?: V; lte?: V; has?: unknown; same?: string; contains?: string }
export type Where<R> = { [K in keyof R]?: R[K] | null | Test<R[K]> };
/** `due_on` rises, `-due_on` falls. Ties are broken by ID, rows without a value come last both ways. */
export type Order<R> = (Key<R> | `-${Key<R>}`)[];
export interface ListOptions<R> { where?: Where<R>; order?: Order<R>; limit?: number; after?: string | null }
export interface Page<R> { rows: R[]; next: string | null }

/** Rows that come back are copies: every known field is there, null when it has no value, a list never null. */
export interface Read<T = Any> {
  get<K extends Key<T>>(thing: K, id: string | null | undefined): Promise<T[K] | null>;
  /** the first row by ID, or null */
  find<K extends Key<T>>(thing: K, where: Where<T[K]>): Promise<T[K] | null>;
  list<K extends Key<T>>(thing: K, options?: ListOptions<T[K]>): Promise<Page<T[K]>>;
  count<K extends Key<T>>(thing: K, where?: Where<T[K]>): Promise<number>;
  max<K extends Key<T>, F extends Key<T[K]>>(thing: K, field: F, where?: Where<T[K]>): Promise<T[K][F] | null>;
}
export interface Tx<T = Any> extends Read<T> {
  /** reads the row and keeps others from changing it until this transaction ends */
  lock<K extends Key<T>>(thing: K, id: string | null | undefined): Promise<T[K] | null>;
  /** without `id` the store makes one; a field left out gets its default */
  add<K extends Key<T>>(thing: K, values: Partial<T[K]>): Promise<T[K]>;
  /** a field left out stays, null takes the value away; throws `not_found` when the row is gone */
  change<K extends Key<T>>(thing: K, id: string, patch: Partial<T[K]>): Promise<T[K]>;
  /** false when it was already gone; what points at it follows TableSpec.onDelete (see checks.ts) */
  remove<K extends Key<T>>(thing: K, id: string): Promise<boolean>;
}
export interface Change { thing: string; id: string; before: Row | null; after: Row | null }

export interface Store<T = Any> {
  readonly kind: 'memory' | 'pg';
  read<R>(fn: (tx: Read<T>) => Promise<R>): Promise<R>;
  /** All or nothing. `fn` may run again after a clash, so it has no outside effects. `watch` hears every changed row. */
  write<R>(fn: (tx: Tx<T>) => Promise<R>, options?: { watch?: (change: Change) => void }): Promise<R>;
  /** everything that is stored, system tables too */
  dump(): Promise<Dump>;
  /** replaces everything in one transaction, with the same checks */
  reset(content: Dump): Promise<void>;
  close(): Promise<void>;
}
export interface StoreOptions {
  tables: Record<string, TableSpec>; // the app's; the store adds systemTables
  shapeVersion: number;
  appId: string;
  appVersion: string;
  folder: string; // '' keeps nothing on disk
  upgrades?: Upgrade[];
  flush?: boolean; // false in tests: no wait for the disk
  say?: (text: string) => void;
}
/**
 * One step to a newer shape: shared/upgrades/<to>.ts exports it as default. Steps add; they never drop a field.
 * `leaves`: things removed or renamed by this step whose rows are meant to stay behind in the saved file.
 */
export interface Upgrade { to: number; up(rows: Dump): Dump | void | Promise<Dump | void>; leaves?: string[] }

export type StoreErrorCode = 'not_unique' | 'not_found' | 'unknown_thing' | 'unknown_field' | 'wrong_type' | 'unknown_choice'
  | 'missing' | 'reference' | 'still_used' | 'read_only' | 'bad_cursor' | 'inside_write' | 'bad_file' | 'in_use';
export class StoreError extends Error {
  code: StoreErrorCode;
  thing: string;
  fields: string[];
  constructor(code: StoreErrorCode, message: string, thing = '', fields: string[] = []) {
    super(`error ${code}: ${message}`);
    this.name = 'StoreError';
    this.code = code; this.thing = thing; this.fields = fields;
  }
}
export function isNotUnique(error: unknown, field?: string): boolean {
  return error instanceof StoreError && error.code === 'not_unique' && (!field || error.fields.includes(field));
}

const f = (type: TableField['type'], required = false): TableField => ({ type, required, many: false, choices: [], refersTo: '' });
const table = (thing: string, fields: Record<string, TableField>): TableSpec =>
  ({ thing, fields: { id: f('id', true), ...fields }, unique: [], onDelete: 'refuse', states: [], startState: '' });

/** The server's own tables. They live beside the app's, so one transaction covers them all. */
export const systemTables: Record<string, TableSpec> = {
  _meta: table('_meta', { data: f('text'), clock_offset_ms: f('whole_number'), content: f('text') }), // one row, id 'meta'
  _once: table('_once', { call: f('text'), user: f('text'), values: f('text'), answer: f('record'), at: f('moment') }),
  _outbox: table('_outbox', {
    at: f('moment'), channel: f('text'), to: f('text'), message: f('text'), text: f('text'), values: f('record'),
    opens: f('record'), code: f('text'), link: f('text'), state: f('text'),
  }),
  _jobs: table('_jobs', { due: f('moment'), call: f('text'), job: f('text'), user: f('text'), values: f('record'), tries: f('whole_number'), state: f('text') }),
  _activity: table('_activity', {
    at: f('moment'), actor: f('text'), role: f('text'), call: f('text'), thing: f('text'), thingId: f('text'), before: f('record'),
    after: f('record'), req: f('text'), tap: f('text'), screen: f('text'), version: f('text'),
  }),
  _codes: table('_codes', { to: f('text'), digits: f('text'), at: f('moment'), n: f('whole_number'), wrong: f('whole_number'), used: f('yes_no') }), // sign-in codes
  _files: table('_files', { type: f('text'), size: f('whole_number'), at: f('moment'), user: f('text') }),
  _marks: table('_marks', { thing: f('text'), row: f('text'), mark: f('text') }), // demo, user, gone
  _payments: table('_payments', { amount: f('whole_number'), currency: f('text'), about: f('text'), state: f('text'), at: f('moment') }),
};
