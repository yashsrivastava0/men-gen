/**
 * The database store (design 3.8). By default PGlite in the data folder: one process, one connection, one transaction at
 * a time. With `url`, a PostgreSQL server: many connections, so writes can really run at the same moment.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { join } from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import type { TableSpec } from '../../../contract';
import { newRow, specOf } from '../checks';
import { StoreError, systemTables, type Change, type Dump, type Row, type Store, type StoreOptions } from '../contract';
import { lockFolder } from '../memory/file';
import { setAside } from './aside';
import type { Connect, SqlClient } from './client';
import { databaseError, translator } from './errors';
import { migrateServer, openMigrated } from './migrations';
import { linkName, pgName } from './names';
import { connectPg } from './server';
import { insert, reader, rowsOf, writer, type Db } from './tx';
import { isLink } from './values';

const TRIES = 3; // a clash with another transaction; only a real server can cause one
/**
 * `migrationsDir`: where the harness writes them. The server runs in the app's folder, so the default fits.
 * `url`: a database server, `postgres://…`; empty or left out means PGlite. `connect`: another driver, for tests.
 */
export interface PgStoreOptions extends StoreOptions { migrationsDir?: string; url?: string; connect?: Connect }

export async function openPgStore(o: PgStoreOptions): Promise<Store> {
  const tables = { ...o.tables, ...systemTables };
  // a server keeps its own data and lets many processes in: the folder lock is for PGlite only
  const unlock = o.folder && !o.url ? lockFolder(o.folder) : () => {};
  try {
    const client = await openClient(o);
    const db = drizzle({ client: client as unknown as PGlite }) as unknown as Db;
    const store = makeStore(db, tables, async () => { await client.close(); unlock(); });
    try { await bringToShape(db, tables, o); } catch (error) { await store.close(); throw error; }
    return store;
  } catch (error) { unlock(); throw error; }
}

async function openClient(o: PgStoreOptions): Promise<SqlClient> {
  const migrations = o.migrationsDir ?? join(process.cwd(), 'backend/migrations');
  const say = o.say ?? (() => {});
  if (!o.url) return (await openMigrated(o.folder ? join(o.folder, 'pg') : '', migrations, say)) as unknown as SqlClient;
  // the address is never printed: it may hold a password
  if (!/^postgres(ql)?:\/\//.test(o.url)) throw new StoreError('bad_file', 'the address of the database server must begin with postgres://');
  const client = await (o.connect ?? connectPg)(o.url);
  try { await migrateServer(client, migrations, say); } catch (error) { await client.close(); throw error; }
  return client;
}

/** A read sees one moment, as on the memory store, also when others write beside it. */
const READ = { accessMode: 'read only', isolationLevel: 'repeatable read' } as const;

function makeStore(db: Db, tables: Record<string, TableSpec>, end: () => Promise<void>): Store {
  const translate = translator(tables);
  const inside = new AsyncLocalStorage<boolean>();
  let closed: Promise<void> | null = null;
  const run = async <T>(write: boolean, fn: (tx: Db) => Promise<T>): Promise<T> => {
    // the only connection is busy with the transaction around us: waiting for it would never end
    if (inside.getStore()) throw new StoreError('inside_write', 'the store cannot be opened again inside a read or a write. Use the `tx` you have');
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await inside.run(true, () => db.transaction((tx) => fn(tx as unknown as Db), write ? { accessMode: 'read write' } : READ));
      } catch (error) {
        const code = databaseError(error)?.code;
        if ((code === '40001' || code === '40P01') && attempt < TRIES) continue;
        throw translate(error);
      }
    }
  };
  return {
    kind: 'pg',
    read: (fn) => run(false, (tx) => fn(reader(tx, tables))),
    async write(fn, { watch } = {}) {
      return run(true, (tx) => fn(writer(tx, tables, translate, (c: Change) => watch?.(c))));
    },
    dump: () => run(false, (tx) => dumpAll(tx, tables)),
    reset: (content) => run(true, (tx) => replaceAll(tx, tables, content)),
    close: () => (closed ??= end()),
  };
}

async function dumpAll(db: Db, tables: Record<string, TableSpec>): Promise<Dump> {
  const read = reader(db, tables), out: Dump = {};
  for (const [thing, spec] of Object.entries(tables)) {
    const extra = new Map((await rowsOf(db, sql`SELECT "id", "_extra"::text AS "extra" FROM ${sql.identifier(pgName(spec.thing))} WHERE "_extra" IS NOT NULL`)).map((r) => [r['id'], JSON.parse(String(r['extra'])) as object]));
    out[thing] = (await read.list(thing)).rows.map((row) => ({ ...extra.get(row.id), ...row }));
  }
  return out;
}
/** Everything goes and the given rows come, in one transaction. Pointers are checked at its end. */
async function replaceAll(db: Db, tables: Record<string, TableSpec>, content: Dump): Promise<void> {
  const names = Object.values(tables).flatMap((t) => [pgName(t.thing), ...Object.entries(t.fields).filter(([, f]) => isLink(f)).map(([name]) => linkName(t.thing, name))]);
  const aside = await setAside(db, names);
  await db.execute(sql`TRUNCATE ${sql.join([...names.map((n) => sql`${sql.identifier(n)}`), ...aside.tables], sql`, `)}`);
  for (const [thing, rows] of Object.entries(content)) {
    const spec = specOf(tables, thing);
    for (const given of rows) {
      const known: Record<string, unknown> = {}, extra: Record<string, unknown> = {};
      for (const [name, value] of Object.entries(given)) (Object.hasOwn(spec.fields, name) ? known : extra)[name] = value;
      await insert(db, spec, newRow(spec, known), Object.keys(extra).length ? extra : null);
    }
  }
  await aside.putBack();
}

/** The app's own upgrade steps fill what a migration only made room for (design 8.5). All of them, or none. */
async function bringToShape(db: Db, tables: Record<string, TableSpec>, o: PgStoreOptions): Promise<void> {
  await db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const kept = new Map((await rowsOf(tx, sql`SELECT "key", "value" FROM "_store"`)).map((r) => [r['key'], String(r['value'])]));
    if (kept.has('app') && kept.get('app') !== o.appId) throw new StoreError('bad_file', `${o.folder} holds the data of the app "${kept.get('app')}". Give this app its own folder`);
    const shape = Number(kept.get('shape') ?? o.shapeVersion);
    const steps = (o.upgrades ?? []).filter((u) => u.to > shape && u.to <= o.shapeVersion).sort((a, b) => a.to - b.to);
    if (steps.length) {
      let rows = await dumpAll(tx, tables);
      for (const step of steps) rows = (await step.up(rows)) ?? rows;
      await replaceAll(tx, tables, rows as Record<string, Row[]>);
    }
    for (const [key, value] of [['app', o.appId], ['shape', String(Math.max(shape, o.shapeVersion))], ['version', o.appVersion]]) {
      await tx.execute(sql`INSERT INTO "_store" ("key", "value") VALUES (${key}, ${value}) ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value"`);
    }
  });
}
