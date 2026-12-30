/** The store on a real Postgres server: the shared contract, two writers at once, and changes of the tables (design 3.8). */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../../../src/backend/migrate.ts';
import { field, small } from '../backend/model.ts';
import { connect, DRIVER, freshDatabase, NO_SERVER, SERVER } from './databases.ts';
import { modelFrom, tablesOf, type Table } from './tables.ts';

type Any = any; // eslint-disable-line
// loaded by a path in a variable: the template is type-checked by its own project, not by the harness
const STORE = '../../../template/runtime/server/store';
const { storeContract, contractTables } = await import(/* @vite-ignore */ `${STORE}/conformance.ts`) as { storeContract(name: string, open: (o: object) => Promise<Any>): void; contractTables: Record<string, Table> };
const { openPgStore, moveIntoPg } = await import(/* @vite-ignore */ `${STORE}/pg/index.ts`) as Any;

const open = (url: string, app: string, tables: object): Promise<Any> =>
  openPgStore({ url, connect, tables, shapeVersion: 1, appId: 'contract', appVersion: 'v1', folder: '', migrationsDir: join(app, 'backend/migrations') });
const code = (p: Promise<unknown>): Promise<string> => p.then(() => 'no error', (e: { code?: string; message: string }) => e.code ?? e.message);

describe.skipIf(!SERVER)(SERVER ? `on a Postgres server, through ${DRIVER}` : NO_SERVER, () => {
  let app = '';
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let store: Any;
  beforeAll(async () => {
    app = await mkdtemp(join(tmpdir(), 'mde-server-'));
    await migrate(modelFrom(contractTables), app);
    database = await freshDatabase('contract');
    store = await open(database.url, app, contractTables);
  }, 60_000);
  afterAll(async () => { await store?.close(); await database?.drop(); await rm(app, { recursive: true, force: true }); });

  storeContract('pg server', async () => { await store.reset({}); return { ...store, close: async () => {} }; });

  it('two server processes: the last place goes to one, and a key sent to both is named as `_once`', async () => {
    await store.reset({ Move: [{ id: 'm', places: 1 }] });
    const other = await open(database.url, app, contractTables);
    const book = (s: Any, id: string): Promise<string> => s.write(async (tx: Any) => {
      await tx.lock('Move', 'm');
      if ((await tx.count('Task', { move: 'm' })) >= 1) return 'full';
      await tx.add('Task', { id, move: 'm', title: id });
      return 'yes';
    });
    expect((await Promise.all([book(store, 'a'), book(other, 'b')])).sort()).toEqual(['full', 'yes']);

    let both = 0, go = (): void => {};
    const met = new Promise<void>((done) => { go = done; });
    const send = (s: Any): Promise<Any> => s.write(async (tx: Any) => {
      await tx.get('_once', 'k');
      if ((both += 1) === 2) go();
      await met; // both have looked before either writes: only the database can stop the second one
      await tx.add('_once', { id: 'k', answer: 1 });
    }).then(() => 'saved', (e: Any) => `${e.code} ${e.thing}`);
    expect((await Promise.all([send(store), send(other)])).sort()).toEqual(['not_unique _once', 'saved']);
    await other.close();
  }, 30_000);

  it('a later change runs and keeps the rows; a failed one changes nothing; an edited one is refused; data moves in', async () => {
    const own = await mkdtemp(join(tmpdir(), 'mde-server-app-'));
    await migrate(small(), own);
    const db = await freshDatabase('changes');
    let s = await open(db.url, own, tablesOf(small()));
    const saved = { Move: [{ id: 'm1', owner: 'p1', day: '2027-01-05' }], Parent: [{ id: 'p1', name: 'Zoë', move: 'm1', later: { a: [1] } }] };
    expect(await moveIntoPg(saved, s)).toMatchObject({ ok: true, different: [] });
    expect((await moveIntoPg(saved, s)).ok).toBe(false); // never over rows that are there
    await s.close();

    const next = small();
    next.model_version = 2;
    next.things['Parent']!.fields['nick'] = field('text');
    await migrate(next, own);
    s = await open(db.url, own, tablesOf(next));
    expect(await s.read((tx: Any) => tx.get('Parent', 'p1'))).toEqual({ id: 'p1', name: 'Zoë', move: 'm1', nick: null });
    await s.close();

    const migrations = join(own, 'backend/migrations');
    await writeFile(join(migrations, '0003_good.sql'), 'ALTER TABLE "Parent" ADD COLUMN "z" text;');
    await writeFile(join(migrations, '0004_bad.sql'), 'SELECT nonsense;');
    expect(await code(open(db.url, own, tablesOf(next)))).toBe('bad_file');
    await rm(join(migrations, '0004_bad.sql'));
    await writeFile(join(migrations, '0003_good.sql'), 'SELECT 1;'); // 0003 never ran: the failed start took it back
    s = await open(db.url, own, tablesOf(next));
    expect(await s.read((tx: Any) => tx.count('Parent'))).toBe(1);
    // a list the app no longer has still points at its thing: the rows can be replaced all the same, twice
    await s.reset({ ...(await s.dump()), Task: [{ id: 't1', title: 'x', move: 'm1', state: 'done', helpers: ['p1'] }] });
    await s.close();
    delete next.things['Task']!.fields['helpers'];
    await migrate(next, own);
    s = await open(db.url, own, tablesOf(next));
    for (let i = 0; i < 2; i += 1) await s.reset(await s.dump());
    expect(await s.read((tx: Any) => tx.count('Task'))).toBe(1);
    await s.close();

    await writeFile(join(migrations, '0001_first.sql'), `${await readFile(join(migrations, '0001_first.sql'), 'utf8')}-- edited\n`);
    expect(await code(open(db.url, own, tablesOf(next)))).toBe('bad_file');
    await db.drop();
    await rm(own, { recursive: true, force: true });
  }, 60_000);
});
