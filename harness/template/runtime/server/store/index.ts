/** Opens the store the environment names. The database store is loaded only when it is asked for. */
import type { Store, StoreOptions } from './contract';

export async function openStore(kind: string, options: StoreOptions): Promise<Store> {
  if (kind === 'memory') return (await import('./memory')).openMemoryStore(options);
  if (kind === 'pg') {
    const path = './pg';
    // the one setting that names a database server; without it the database is PGlite in the data folder
    const url = process.env.MDE_DATABASE_URL ?? '';
    return ((await import(path)) as { openPgStore(o: StoreOptions & { url: string }): Promise<Store> }).openPgStore({ ...options, url });
  }
  throw new Error(`error bad_setting: MDE_STORE is "${kind}". Use memory or pg`);
}
