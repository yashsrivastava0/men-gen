/** The shared store contract (runtime/server/store/conformance.ts) on PGlite; its tables come from the harness's own migration. */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { migrate } from '../../../src/backend/migrate.ts';
import { modelFrom, type Table } from './tables.ts';

const STORE = '../../../template/runtime/server/store';
const { storeContract, contractTables } = await import(/* @vite-ignore */ `${STORE}/conformance.ts`) as { storeContract(name: string, open: (o: object) => Promise<unknown>): void; contractTables: Record<string, Table> };
const { openPgStore } = await import(/* @vite-ignore */ `${STORE}/pg/index.ts`) as { openPgStore(o: object): Promise<unknown> };

interface Store { reset(content: object): Promise<void>; close(): Promise<void> }
const app = mkdtempSync(join(tmpdir(), 'mde-pg-contract-'));
await migrate(modelFrom(contractTables), app);
// starting a database takes seconds, so every case gets the same one, emptied
let store: Store;
beforeAll(async () => {
  store = await openPgStore({ tables: contractTables, shapeVersion: 1, appId: 'contract', appVersion: 'v1', folder: '', migrationsDir: join(app, 'backend/migrations') }) as Store;
}, 120_000);
storeContract('pg', async () => {
  await store.reset({});
  return { ...store, close: async () => {} };
});
afterAll(async () => { await store?.close(); rmSync(app, { recursive: true, force: true }); });

it('the migration an app runs for the proof contract_pg is what the generator makes today', () => {
  const first = 'migrations/0001_first.sql';
  const kept = readFileSync(resolve(import.meta.dirname, '../../../template/runtime/server/store/proofs', first), 'utf8');
  expect(kept).toBe(readFileSync(join(app, 'backend', first), 'utf8'));
});
