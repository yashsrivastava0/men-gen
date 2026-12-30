/**
 * The real Postgres server of the store tests, when one is named: MDE_TEST_DATABASE_URL=postgres://user@127.0.0.1:54329/postgres
 * (a private cluster, never port 5432). Every user of it gets a database of its own, dropped afterwards.
 */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { connectWire } from './wire.ts';

const template = resolve(import.meta.dirname, '../../../template');
export const SERVER = process.env['MDE_TEST_DATABASE_URL'] ?? '';
export const NO_SERVER = 'skipped: no Postgres server given (set MDE_TEST_DATABASE_URL)';
if (SERVER && ['', '5432'].includes(new URL(SERVER).port)) throw new Error('error port: never 5432. Give a private cluster on another port');

const hasDriver = ((): boolean => { try { createRequire(resolve(template, 'package.json')).resolve('pg'); return true; } catch { return false; } })();
/** The app's own adapter when its driver is installed, else the test client: the store's SQL is the same. */
export const DRIVER = hasDriver ? 'pg' : 'the test client of wire.ts';
export const connect: typeof connectWire = hasDriver
  ? ((await import(/* @vite-ignore */ `${template}/runtime/server/store/pg/server.ts`)) as { connectPg: typeof connectWire }).connectPg
  : connectWire;

let made = 0;
export async function freshDatabase(label: string): Promise<{ url: string; drop(): Promise<void> }> {
  const name = `mde_${label}_${process.pid}_${made += 1}`;
  const run = async (sql: string): Promise<void> => {
    const admin = await connect(SERVER);
    try { await admin.exec(sql); } finally { await admin.close(); }
  };
  await run(`CREATE DATABASE "${name}" TEMPLATE template0 ENCODING 'UTF8'`);
  return { url: Object.assign(new URL(SERVER), { pathname: `/${name}` }).href, drop: () => run(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`) };
}
