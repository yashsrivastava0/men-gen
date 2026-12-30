/** What the database store needs from a database. PGlite has this shape by itself; a server gets it from ./server. */
export interface SqlRunner {
  /** several statements, no values */
  exec(sql: string): Promise<unknown>;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
export interface SqlClient extends SqlRunner {
  /** commits when `fn` returns, takes everything back when it throws */
  transaction<T>(fn: (tx: SqlRunner) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
export type Connect = (url: string) => Promise<SqlClient>;
