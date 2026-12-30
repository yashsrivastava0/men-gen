/** The database store: one process, one connection, one transaction at a time (design 3.8). */
import { AsyncLocalStorage } from 'node:async_hooks';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import type { TableSpec } from '../../../contract';
import { newRow, specOf } from '../checks';
import { StoreError, systemTables, type Change, type Dump, type Row, type Store, type StoreOptions } from '../contract';
import { lockFolder } from '../memory/file';
import { databaseError, translator } from './errors';
import { openMigrated } from './migrations';
import { linkName, pgName } from './names';
import { insert, reader, rowsOf, writer, type Db } from './tx';
import { isLink } from './values';

const TRIES = 3; // a clash with another transaction; only a real server can cause one
/** `migrationsDir`: where the harness writes them. The server runs in the app's folder, so the default fits */
export interface PgStoreOptions extends StoreOptions { migrationsDir?: string }

export async function openPgStore(o: PgStoreOptions): Promise<Store> {
  const tables = { ...o.tables, ...systemTables };
  const unlock = o.folder ? lockFolder(o.folder) : () => {};
  try {
    const client = await openMigrated(o.folder ? join(o.folder, 'pg') : '', o.migrationsDir ?? join(process.cwd(), 'backend/migrations'), o.say ?? (() => {}));
    const db = drizzle({ client }) as unknown as Db;
    const store = makeStore(db, tables, async () => { await client.close(); unlock(); });
    try { await bringToShape(db, tables, o); } catch (error) { await store.close(); throw error; }
    return store;
  } catch (error) { unlock(); throw error; }
}

function makeStore(db: Db, tables: Record<string, TableSpec>, end: () => Promise<void>): Store {
  const translate = translator(tables);
  const inside = new AsyncLocalStorage<boolean>();
  let closed: Promise<void> | null = null;
  const run = async <T>(write: boolean, fn: (tx: Db) => Promise<T>): Promise<T> => {
    // the only connection is busy with the transaction around us: waiting for it would never end
    if (inside.getStore()) throw new StoreError('inside_write', 'the store cannot be opened again inside a read or a write. Use the `tx` you have');
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await inside.run(true, () => db.transaction((tx) => fn(tx as unknown as Db), { accessMode: write ? 'read write' : 'read only' }));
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
  await db.execute(sql`TRUNCATE ${sql.join(names.map((n) => sql.identifier(n)), sql`, `)}`);
  for (const [thing, rows] of Object.entries(content)) {
    const spec = specOf(tables, thing);
    for (const given of rows) {
      const known: Record<string, unknown> = {}, extra: Record<string, unknown> = {};
      for (const [name, value] of Object.entries(given)) (Object.hasOwn(spec.fields, name) ? known : extra)[name] = value;
      await insert(db, spec, newRow(spec, known), Object.keys(extra).length ? extra : null);
    }
  }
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
