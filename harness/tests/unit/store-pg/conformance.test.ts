/** The shared store contract (runtime/server/store/conformance.ts) on PGlite; its tables come from the harness's own migration. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll } from 'vitest';
import { migrate } from '../../../src/backend/migrate.ts';
import { modelFrom, type Table } from './tables.ts';

const STORE = '../../../template/runtime/server/store';
const { storeContract, contractTables } = await import(/* @vite-ignore */ `${STORE}/conformance.ts`) as { storeContract(name: string, open: (o: object) => Promise<unknown>): void; contractTables: Record<string, Table> };
const { openPgStore } = await import(/* @vite-ignore */ `${STORE}/pg/index.ts`) as { openPgStore(o: object): Promise<unknown> };

interface Store { reset(content: object): Promise<void>; close(): Promise<void> }
const app = mkdtempSync(join(tmpdir(), 'mde-pg-contract-'));
await migrate(modelFrom(contractTables), app);
// starting a database takes seconds, so every case gets the same one, emptied
let shared: Promise<Store> | null = null;
storeContract('pg', async (o) => {
  shared ??= openPgStore({ ...o, folder: '', migrationsDir: join(app, 'backend/migrations') }) as Promise<Store>;
  const store = await shared;
  await store.reset({});
  return { ...store, close: async () => {} };
});
afterAll(async () => { await (await shared)?.close(); rmSync(app, { recursive: true, force: true }); });
