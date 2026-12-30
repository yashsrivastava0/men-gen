/** Opens the store the environment names. The database store is loaded only when it is asked for. */
import type { Store, StoreOptions } from './contract';

export async function openStore(kind: string, options: StoreOptions): Promise<Store> {
  if (kind === 'memory') return (await import('./memory')).openMemoryStore(options);
  if (kind === 'pg') {
    const path = './pg';
    return ((await import(path)) as { openPgStore(o: StoreOptions): Promise<Store> }).openPgStore(options);
  }
  throw new Error(`error bad_setting: MDE_STORE is "${kind}". Use memory or pg`);
}
