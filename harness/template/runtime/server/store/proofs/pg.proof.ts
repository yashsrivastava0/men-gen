/** Proof `contract_pg`: the same rules on the database, on the tables the harness's generator makes for them. */
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll } from 'vitest';
import { contractTables, storeContract } from '../conformance';
import type { Store } from '../contract';
import { openPgStore } from '../pg';

const migrationsDir = fileURLToPath(new URL('./migrations', import.meta.url));
// starting a database takes seconds, so every case gets the same one, emptied; always in memory, never a server's
let store: Store;
beforeAll(async () => {
  store = await openPgStore({ tables: contractTables, shapeVersion: 1, appId: 'contract', appVersion: 'v1', folder: '', migrationsDir });
}, 120_000);
storeContract('pg', async () => {
  await store.reset({});
  return { ...store, close: async () => {} };
});
afterAll(async () => { await store?.close(); });
