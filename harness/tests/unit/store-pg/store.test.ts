/** The store contract (design 3.6) on PGlite, on tables the harness made from a model: the generator and the store are proven together. */
import { cp, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { migrate } from '../../../src/backend/migrate.ts';
import * as ours from '../../../src/backend/names.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { field, small } from '../backend/model.ts';
import { connect, freshDatabase, NO_SERVER, SERVER } from './databases.ts';

// loaded by a path in a variable: the template is type-checked by its own project, not by the harness
const TEMPLATE = '../../../template/runtime/server/store';
type Any = any; // eslint-disable-line
const { openPgStore, moveIntoPg } = (await import(/* @vite-ignore */ `${TEMPLATE}/pg/index.ts`)) as Any;
const theirs = (await import(/* @vite-ignore */ `${TEMPLATE}/pg/names.ts`)) as Any;
const { uniqueName } = (await import(/* @vite-ignore */ `${TEMPLATE}/pg/errors.ts`)) as Any;

const tablesOf = (model: AppModel): Any => Object.fromEntries(Object.entries(model.things).map(([thing, t]) => [thing, {
  thing, unique: t.unique, onDelete: t.on_delete, states: [], startState: '',
  fields: Object.fromEntries(Object.entries(t.fields).map(([n, f]) => [n, { type: f.type, required: f.required, many: f.many, choices: f.choices, refersTo: f.refers_to }])),
}]));
let app: string;
const options = (folder: string, model = small()): Any => ({ tables: tablesOf(model), shapeVersion: 1, appId: 'test', appVersion: 'v1', folder, migrationsDir: join(app, 'backend/migrations') });
const code = async (p: Promise<unknown>): Promise<string> => p.then(() => 'no error', (e: { code?: string; message: string }) => e.code ?? e.message);

let store: Any;
let started = 0;
beforeAll(async () => {
  app = await mkdtemp(join(tmpdir(), 'mde-pg-'));
  await migrate(small(), app);
}, 60_000);
afterAll(async () => { await rm(app, { recursive: true, force: true }); });

const home = (): Promise<void> => store.write(async (tx: Any) => {
  await tx.add('Move', { id: 'm1', owner: 'p1' }); // points at a row that comes later
  await tx.add('Parent', { id: 'p1', name: 'Anna', move: 'm1' });
});
const task = (o: object = {}): object => ({ title: 'a', move: 'm1', state: 'done', ...o });

describe.each([
  { where: 'on PGlite', skip: false, server: false },
  { where: SERVER ? 'on a Postgres server' : NO_SERVER, skip: !SERVER, server: true },
])('the store contract $where', ({ skip, server }) => {
  let drop = async (): Promise<void> => {};
  beforeAll(async () => {
    if (skip) return;
    const database = server ? await freshDatabase('store') : null;
    if (database) drop = () => database.drop();
    const t0 = performance.now();
    store = await openPgStore({ ...options(''), ...(database ? { url: database.url, connect } : {}) });
    started = performance.now() - t0;
    console.log(`first start ${server ? 'on the server' : 'in memory'} with the first migration: ${Math.round(started)} ms`);
  }, 60_000);
  afterAll(async () => { if (!skip) await store?.close(); await drop(); });
  beforeEach(async () => { if (!skip) await store.reset({}); });

  it.skipIf(skip)('rule 5: two rows may point at each other; a pointer to nothing is refused at commit', async () => {
    await home();
    expect((await store.read((tx: Any) => tx.get('Move', 'm1'))).owner).toBe('p1');
    expect(await code(store.write((tx: Any) => tx.change('Parent', 'p1', { move: 'nowhere' })))).toBe('reference');
    expect(await code(store.write((tx: Any) => tx.remove('Move', 'm1')))).toBe('still_used');
  });
  it.skipIf(skip)('rule 4: "Anna" and " anna" are the same, and only one open task fits a move', async () => {
    await home();
    expect(await code(store.write((tx: Any) => tx.add('Parent', { name: ' anna', move: 'm1' })))).toBe('not_unique');
    await store.write((tx: Any) => tx.add('Task', task({ state: 'open' })));
    await store.write((tx: Any) => tx.add('Task', task()));
    expect(await code(store.write((tx: Any) => tx.add('Task', task({ state: 'open' }))))).toBe('not_unique');
  });
  it.skipIf(skip)('rule 6: a caught "not unique" leaves the transaction usable; a failure undoes all writes', async () => {
    await home();
    await store.write(async (tx: Any) => {
      expect(await code(tx.add('Parent', { name: 'ANNA', move: 'm1' }))).toBe('not_unique');
      await tx.add('Parent', { id: 'p2', name: 'Ben', move: 'm1' });
    });
    expect(await store.read((tx: Any) => tx.count('Parent'))).toBe(2);
    expect(await code(store.write(async (tx: Any) => { await tx.add('Task', task()); await tx.add('_outbox', { text: 'x' }); throw new Error('stop'); }))).toBe('stop');
    expect(await store.read(async (tx: Any) => (await tx.count('Task')) + (await tx.count('_outbox')))).toBe(0);
  });
  it.skipIf(skip)('rules 1 and 2: 25 rows, missing values last both ways, none lost and none twice', async () => {
    await home();
    await store.write(async (tx: Any) => { for (let i = 0; i < 25; i += 1) await tx.add('Task', task({ price: i % 5 === 0 ? null : i % 3, title: i % 2 ? 'Émile' : '😀' })); });
    for (const order of [['price'], ['-price', 'title'], ['title', '-price'], []]) {
      const seen: Any[] = [];
      let after: string | null = null;
      do {
        const page: Any = await store.read((tx: Any) => tx.list('Task', { order, limit: 4, after }));
        seen.push(...page.rows);
        after = page.next;
      } while (after);
      expect(new Set(seen.map((r) => r.id)).size).toBe(25);
      expect(seen).toHaveLength(25);
      if (order[0]?.endsWith('price')) expect(seen.slice(-5).every((r) => r.price === null)).toBe(true);
    }
    const { next } = await store.read((tx: Any) => tx.list('Task', { order: ['price'], limit: 4 }));
    expect(await code(store.read((tx: Any) => tx.list('Task', { order: ['title'], limit: 4, after: next })))).toBe('bad_cursor');
  });
  it.skipIf(skip)('rules 3, 9, 10, 11: left out, null and empty differ; money, moments, lists and records come back the same; unknown is refused', async () => {
    await home();
    const row = { id: 't1', title: '', price: 9007199254740991, done_at: '2027-01-05T23:40:59.9-11:00', helpers: ['p1'], days: ['tue', 'mon'], weight: 0.1 };
    await store.write((tx: Any) => tx.add('Task', task(row)));
    const read = (): Promise<Any> => store.read((tx: Any) => tx.get('Task', 't1'));
    expect(await read()).toEqual({ ...task(row), done_at: '2027-01-06T10:40:59Z' });
    await store.write((tx: Any) => tx.change('Task', 't1', { price: null }));
    expect(await read()).toMatchObject({ price: null, title: '', weight: 0.1, days: ['tue', 'mon'] });
    expect(await code(store.write((tx: Any) => tx.change('Task', 't1', { colour: 'red' })))).toBe('unknown_field');
    expect(await code(store.write((tx: Any) => tx.change('Task', 't1', { price: 1.5 })))).toBe('wrong_type');
    expect(await code(store.write((tx: Any) => tx.change('Task', 't1', { state: 'lost' })))).toBe('unknown_choice');
    (await read()).title = 'changed outside';
    expect((await read()).title).toBe('');
  });
  it.skipIf(skip)('rule 7: two people book the last place at the same moment: one yes, one full; a nested write is refused, not hung', async () => {
    await home();
    const book = (): Promise<string> => store.write(async (tx: Any) => {
      await tx.lock('Move', 'm1');
      if ((await tx.count('Task', { move: 'm1' })) >= 1) return 'full';
      await tx.add('Task', task());
      return 'yes';
    });
    expect((await Promise.all([book(), book()])).sort()).toEqual(['full', 'yes']);
    expect(await code(store.write(() => store.write(async () => 1)))).toBe('inside_write');
  });
  it.skipIf(skip)('delete then change is not found; delete twice is yes; a read cannot write', async () => {
    await home();
    await store.write((tx: Any) => tx.add('Task', task({ id: 't1' })));
    expect(await store.write((tx: Any) => tx.remove('Task', 't1'))).toBe(true);
    expect(await store.write((tx: Any) => tx.remove('Task', 't1'))).toBe(false);
    expect(await code(store.write((tx: Any) => tx.change('Task', 't1', { title: 'x' })))).toBe('not_found');
    expect(await store.read(async (tx: Any) => 'add' in tx)).toBe(false);
  });
  it.skipIf(skip)('filters: ranges, lists, same, contains', async () => {
    await home();
    await store.write(async (tx: Any) => { for (const [i, title] of ['Box one', 'box TWO', 'Lamp'].entries()) await tx.add('Task', task({ title, price: i, helpers: i ? ['p1'] : [] })); });
    const n = (where: object): Promise<number> => store.read((tx: Any) => tx.count('Task', where));
    expect([await n({ title: { contains: 'BOX' } }), await n({ title: { same: 'lamp ' } }), await n({ price: { gte: 1, lt: 2 } }), await n({ helpers: { has: 'p1' } }), await n({ price: { in: [0, 2] } }), await n({ state: { not: 'done' } })]).toEqual([2, 1, 1, 2, 2, 0]);
  });
});

describe('the folder on disk', () => {
  it('keeps everything after a restart, runs a later migration, and puts the folder back when one fails', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'mde-pg-disk-'));
    const own = await mkdtemp(join(tmpdir(), 'mde-pg-app-'));
    await cp(app, own, { recursive: true });
    const open = (model = small()): Promise<Any> => openPgStore({ ...options(folder, model), migrationsDir: join(own, 'backend/migrations') });
    const time = async (what: string, job: () => Promise<Any>): Promise<Any> => { const t = performance.now(); const r = await job(); console.log(`${what}: ${Math.round(performance.now() - t)} ms`); return r; };
    let s = await time('first start on disk', open);
    await s.write(async (tx: Any) => { await tx.add('Move', { id: 'm1', owner: 'p1' }); await tx.add('Parent', { id: 'p1', name: 'Anna', move: 'm1' }); });
    expect(await code(open())).toBe('in_use');
    await s.close();
    const next = small();
    next.model_version = 2;
    next.things['Parent']!.fields['nick'] = field('text');
    await migrate(next, own);
    s = await time('start with one later migration and a copy of the folder', () => open(next));
    expect(await s.read((tx: Any) => tx.get('Parent', 'p1'))).toEqual({ id: 'p1', name: 'Anna', move: 'm1', nick: null });
    await s.close();
    await writeFile(join(own, 'backend/migrations/0003_bad.sql'), 'ALTER TABLE "Parent" ADD COLUMN "z" text; SELECT nonsense;');
    expect(await code(open(next))).toBe('bad_file');
    await rm(join(own, 'backend/migrations/0003_bad.sql'));
    s = await time('normal start', () => open(next));
    expect(await s.read((tx: Any) => tx.count('Parent'))).toBe(1);
    await s.close();
    expect((await readdir(folder)).includes('store.lock')).toBe(false);
  }, 120_000);
});

it('a list of pointers the app no longer has: the data can still be replaced, and its rows stay for rows that stay', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'mde-pg-gone-'));
  const own = await mkdtemp(join(tmpdir(), 'mde-pg-gone-app-'));
  await cp(app, own, { recursive: true });
  const open = (model: AppModel): Promise<Any> => openPgStore({ ...options(folder, model), migrationsDir: join(own, 'backend/migrations') });
  let s = await open(small());
  await s.reset({ Move: [{ id: 'm1', owner: 'p1' }], Parent: [{ id: 'p1', name: 'Anna', move: 'm1' }], Task: [task({ id: 't1', helpers: ['p1'] }), task({ id: 't2', helpers: ['p1'] })] });
  await s.close();
  const next = small();
  next.model_version = 2;
  delete next.things['Task']!.fields['helpers'];
  await migrate(next, own);
  s = await open(next);
  await s.reset({ ...(await s.dump()), Task: [task({ id: 't1' })] });
  await s.close();
  const { PGlite } = await import(/* @vite-ignore */ `${'../../../template/node_modules/@electric-sql/pglite'}/dist/index.js`) as Any;
  const raw = new PGlite(join(folder, 'pg'));
  expect((await raw.query('SELECT "from", "to" FROM "Task__helpers"')).rows).toEqual([{ from: 't1', to: 'p1' }]);
  await raw.close();
  for (const dir of [folder, own]) await rm(dir, { recursive: true, force: true });
}, 120_000);

describe('moving the preview data', () => {
  beforeAll(async () => { store = await openPgStore(options('')); }, 60_000);
  afterAll(async () => { await store?.close(); });
  beforeEach(() => store.reset({}));
  it('moves every row with its ID, the system tables and fields of a newer version, and compares them', async () => {
    const saved = {
      Move: [{ id: 'm1', owner: 'p1', day: '2027-01-05' }], Parent: [{ id: 'p1', name: 'Zoë', move: 'm1', later: { a: [1] } }],
      Task: [{ id: 't1', title: 'x', move: 'm1', state: 'open', price: 5, done_at: null, helpers: ['p1'], days: [], weight: null }],
      _once: [{ id: 'k1', call: 'addTask', user: 'p1', values: '{}', answer: { ok: true }, at: '2027-01-05T10:00:00Z' }], _marks: [{ id: 'x', thing: 'Task', row: 't1', mark: 'user' }],
    };
    const report = await moveIntoPg(saved, store);
    expect(report).toMatchObject({ ok: true, different: [] });
    expect(report.counts.Task).toEqual({ before: 1, after: 1 });
    expect((await store.dump()).Parent[0]).toEqual(saved.Parent[0]);
    expect((await moveIntoPg(saved, store)).ok).toBe(false); // never over rows that are there
  });
  it('keeps nothing when one row does not fit', async () => {
    const report = await moveIntoPg({ Parent: [{ id: 'p1', name: 'A', move: null }, { id: 'p2', name: 'B', move: 'gone' }] }, store);
    expect(report.ok).toBe(false);
    expect(await store.read((tx: Any) => tx.count('Parent'))).toBe(0);
  });
});

it('the harness and the app give the same names', () => {
  const long = 'x'.repeat(70);
  for (const n of ['Task', long, 'é'.repeat(40)]) {
    expect(theirs.pgName(n)).toBe(ours.pgName(n));
    expect(theirs.keyName(n, long)).toBe(ours.keyName(n, long));
    expect(uniqueName(n, { fields: ['a', long], when: 'a=b' })).toBe(ours.uniqueName(n, { fields: ['a', long], when: 'a=b' }));
  }
});
