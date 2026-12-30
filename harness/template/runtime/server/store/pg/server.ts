/** A real PostgreSQL server in the shape the store knows. The driver "pg" is loaded only when a server is named. */
import { StoreError } from '../contract';
import type { Connect, SqlRunner } from './client';

type Ask = (query: string | { text: string; values?: unknown[] }) => Promise<{ rows: unknown[] }>;
interface Held { query: Ask; release(broken?: boolean): void }
interface Pool { query: Ask; connect(): Promise<Held>; on(event: 'error', fn: () => void): void; end(): Promise<void> }
type PoolClass = new (options: { connectionString: string; options: string }) => Pool;

const runner = (ask: Ask): SqlRunner => ({
  exec: (sql) => ask(sql),
  query: async <T>(text: string, values?: unknown[]) => ({ rows: (await ask(values ? { text, values } : { text })).rows as T[] }),
});

async function driver(): Promise<PoolClass> {
  const name = 'pg';
  try {
    const found = (await import(/* @vite-ignore */ name)) as { Pool?: PoolClass; default?: { Pool: PoolClass } };
    return (found.default?.Pool ?? found.Pool)!;
  } catch {
    throw new StoreError('bad_file', 'a database server is named, but the driver "pg" is not installed in the app. Run: pnpm add pg');
  }
}

export const connectPg: Connect = async (url) => {
  const Pool = await driver();
  const pool = new Pool({ connectionString: url, options: '-c TimeZone=UTC -c client_min_messages=warning' });
  pool.on('error', () => {}); // the server closed an idle connection: the next query opens a new one
  return {
    ...runner((q) => pool.query(q)),
    async transaction(fn) {
      const held = await pool.connect();
      let broken = false;
      try {
        await held.query('BEGIN');
        try {
          const result = await fn(runner((q) => held.query(q)));
          await held.query('COMMIT');
          return result;
        } catch (error) {
          await held.query('ROLLBACK').catch(() => { broken = true; });
          throw error;
        }
      } finally { held.release(broken); }
    },
    close: () => pool.end(),
  };
};
