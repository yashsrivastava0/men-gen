/** Later changes of the model, run on a real database with rows in it: rename, wider number, new choice and table, a removed and a dropped thing. */
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate, type MigrateResult } from '../../../src/backend/migrate.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { field, small, thing } from '../backend/model.ts';
import { connect, freshDatabase, NO_SERVER, SERVER } from './databases.ts';

interface Client { exec(sql: string): Promise<unknown>; query<T>(sql: string): Promise<{ rows: T[] }>; close(): Promise<void> }
async function pglite(): Promise<Client> {
  const { PGlite } = await import(/* @vite-ignore */ resolve(import.meta.dirname, '../../../template/node_modules/@electric-sql/pglite/dist/index.js')) as { PGlite: new () => Client };
  return new PGlite();
}
async function onServer(): Promise<Client> {
  const database = await freshDatabase('changes');
  const client = await connect(database.url) as Client;
  return { exec: (sql) => client.exec(sql), query: (sql) => client.query(sql), close: async () => { await client.close(); await database.drop(); } };
}

describe.each([
  { where: 'on PGlite', make: pglite, skip: false },
  { where: SERVER ? 'on a Postgres server' : NO_SERVER, make: onServer, skip: !SERVER },
])('later changes $where', ({ make, skip }) => {
  let app = '';
  let db: Client;
  const run = async (result: MigrateResult): Promise<void> => { await db.exec(await readFile(join(app, result.migration!), 'utf8')); };
  const one = async (sql: string): Promise<Record<string, unknown>> => (await db.query<Record<string, unknown>>(sql)).rows[0]!;

  beforeAll(async () => {
    if (skip) return;
    app = await mkdtemp(join(tmpdir(), 'mde-changes-'));
    db = await make();
    await run(await migrate(small(), app));
    await db.exec(`BEGIN; INSERT INTO "Move" ("id", "owner") VALUES ('m1', 'p1'); INSERT INTO "Parent" ("id", "name", "name__key", "move") VALUES ('p1', 'Anna', 'anna', 'm1');
      INSERT INTO "Task" ("id", "title", "title__key", "move", "state", "price") VALUES ('t1', 'Box', 'box', 'm1', 'open', 5); INSERT INTO "Task__helpers" VALUES ('t1', 0, 'p1'); COMMIT;`);
  }, 120_000);
  afterAll(async () => { await db?.close(); if (app) await rm(app, { recursive: true, force: true }); });

  let model: AppModel;
  it.skipIf(skip)('renames fields of every kind and keeps their values, wider numbers and new choices included', async () => {
    model = small();
    model.model_version = 2;
    const { title, state, price, helpers, move, ...rest } = model.things['Task']!.fields;
    model.things['Task']!.fields = { ...rest, name: title!, status: { ...state!, choices: ['open', 'done', 'late'] }, price: price!, people: helpers!, home: move! };
    model.things['Task']!.unique = [{ fields: ['home'], when: 'status=open' }];
    model.things['Box'] = thing({ size: field('whole_number'), task: field('reference', { refers_to: 'Task' }) });
    const renames = [['title', 'name'], ['state', 'status'], ['helpers', 'people'], ['move', 'home']].map(([from, to]) => ({ thing: 'Task', from: from!, to: to! }));
    await run(await migrate(model, app, { renames }));
    expect(await one('SELECT "name", "name__key", "status", "home" FROM "Task"')).toEqual({ name: 'Box', name__key: 'box', status: 'open', home: 'm1' });
    expect(await one('SELECT "to" FROM "Task__people"')).toEqual({ to: 'p1' });
    await db.exec(`UPDATE "Task" SET "status" = 'late'; INSERT INTO "Box" ("id", "size", "task") VALUES ('b1', 9007199254740991, 't1');`);
    await expect(db.exec(`UPDATE "Task" SET "status" = 'lost'`)).rejects.toThrow();
    await expect(db.exec(`UPDATE "Task" SET "home" = 'nowhere'`)).rejects.toThrow();
  }, 60_000);

  it.skipIf(skip)('a whole number becomes a number, and what it held stays exact', async () => {
    model = structuredClone(model);
    model.model_version = 3;
    model.things['Box']!.fields['size'] = field('number');
    await run(await migrate(model, app));
    await db.exec(`INSERT INTO "Box" ("id", "size") VALUES ('b2', 0.1)`);
    expect((await db.query('SELECT "size"::text AS s FROM "Box" ORDER BY "id"')).rows).toEqual([{ s: '9007199254740991' }, { s: '0.1' }]);
  }, 60_000);

  it.skipIf(skip)('a removed thing keeps its rows and stands in nobody\'s way; it is dropped only after a yes', async () => {
    const before = structuredClone(model);
    model = structuredClone(model);
    model.model_version = 4;
    delete model.things['Box'];
    await run(await migrate(model, app));
    expect(await one('SELECT count(*)::int AS n FROM "Box"')).toEqual({ n: 2 });
    await db.exec(`DELETE FROM "Task"`); // the set-aside box pointed at it

    const ops = [{ op: 'thing.remove' as const, why: 'not needed', thing: 'Box' }];
    expect((await migrate(model, app, { ops, drops: ['Box'], userRows: { Box: 2 } })).status).toBe('needs-yes');
    expect((await migrate(before, app, { ops, drops: ['Box'], yes: ['Box'] })).status).toBe('refused'); // in use again: never dropped
    await run(await migrate(model, app, { ops, drops: ['Box'], userRows: { Box: 2 }, yes: ['Box'] }));
    await expect(db.query('SELECT * FROM "Box"')).rejects.toThrow();
  }, 60_000);
});
