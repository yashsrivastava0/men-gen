/** Design 3.6, rows 8 and 12: what was confirmed survives kill -9, nothing is half written, and a lost answer comes back the same. */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { migrate } from '../../../src/backend/migrate.ts';
import { small } from '../backend/model.ts';
import { tablesOf } from './tables.ts';

const template = resolve(import.meta.dirname, '../../../template');
const module = join(template, 'runtime/server/store/pg/index.ts');
interface Row { id: string; [field: string]: unknown }
interface Tx { get(thing: string, id: string): Promise<Row | null>; add(thing: string, values: object): Promise<Row>; count(thing: string): Promise<number> }
interface Store { read<T>(fn: (tx: Tx) => Promise<T>): Promise<T>; write<T>(fn: (tx: Tx) => Promise<T>): Promise<T>; dump(): Promise<Record<string, Row[]>>; close(): Promise<void> }
let app = '';
let folder = '';
const migrations = (): string => join(app, 'backend/migrations');
const open = async (): Promise<Store> => (await import(/* @vite-ignore */ module) as { openPgStore(o: object): Promise<Store> })
  .openPgStore({ tables: tablesOf(small()), shapeVersion: 1, appId: 'kill', appVersion: 'v1', folder, migrationsDir: migrations() });

beforeAll(async () => {
  app = await mkdtemp(join(tmpdir(), 'mde-kill-app-'));
  folder = await mkdtemp(join(tmpdir(), 'mde-kill-data-'));
  await migrate(small(), app);
});
afterAll(async () => { for (const dir of [app, folder]) await rm(dir, { recursive: true, force: true }); });

/** Starts the writer, lets it confirm some writes, kills it a moment later, and gives the last number it confirmed. */
function writeUntilKilled(confirm: number, waitMs: number): Promise<number> {
  return new Promise((done, refuse) => {
    const child = spawn(join(template, 'node_modules/.bin/tsx'), [join(import.meta.dirname, 'kill-child.ts'), module, folder, migrations(), JSON.stringify(tablesOf(small()))], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    let out = '', err = '', seen = 0, killed = false;
    child.stderr.on('data', (c) => { err += String(c); });
    child.stdout.on('data', (c) => {
      out += String(c);
      seen = [...out.matchAll(/saved \d+\n/g)].length;
      if (seen < confirm || killed) return;
      killed = true;
      setTimeout(() => process.kill(-child.pid!, 'SIGKILL'), waitMs); // tsx starts a second process: kill the group
    });
    child.once('close', () => { const last = [...out.matchAll(/saved (\d+)\n/g)].at(-1); if (killed && last) done(Number(last[1])); else refuse(new Error(err.slice(-2000) || 'ended by itself')); });
  });
}

it('three times killed in the middle of writing: every confirmed write is there and none is half there', async () => {
  for (const [round, waitMs] of [3, 11, 7].entries()) {
    const last = await writeUntilKilled(6, waitMs);
    const store = await open();
    const { Move, Parent, _once } = await store.dump();
    await store.close();
    const numbers = (rows: Row[] | undefined): number[] => (rows ?? []).map((r) => Number(r.id.slice(1))).sort((a, b) => a - b);
    expect(numbers(Move), `round ${round + 1}`).toEqual(numbers(Parent));
    expect(numbers(Move)).toEqual(numbers(_once));
    expect(numbers(Move)).toEqual(Array.from({ length: numbers(Move).length }, (_, i) => i));
    expect(numbers(Move).length).toBeGreaterThan(last);
  }
}, 120_000);

it('row 8: the same key twice at once makes one row and one answer, and the answer survives a restart', async () => {
  const once = (store: Store, title: string): Promise<unknown> => store.write(async (tx) => {
    const old = await tx.get('_once', 'addMove:tap-1');
    if (old) return old['answer'];
    const move = await tx.add('Move', { owner: 'p0', day: title });
    await tx.add('_once', { id: 'addMove:tap-1', call: 'addMove', user: 'p0', answer: { move: move.id, day: title } });
    return { move: move.id, day: title };
  });
  let store = await open();
  const before = await store.read((tx) => tx.count('Move'));
  const [a, b] = await Promise.all([once(store, '2027-01-05'), once(store, '2027-01-06')]);
  expect(b).toEqual(a); // the first answer, even with other words
  await store.close(); // the answer got lost on its way; the phone asks again after the restart
  store = await open();
  expect(await once(store, '2027-01-07')).toEqual(a);
  expect(await store.read((tx) => tx.count('Move'))).toBe(before + 1);
  await store.close();
}, 60_000);
