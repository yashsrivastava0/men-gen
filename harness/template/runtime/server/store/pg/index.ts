/** The database store: the same contract as the memory store, on PGlite with Drizzle (design 3.8). */
export { openPgStore, type PgStoreOptions } from './open';
export { moveIntoPg, type MoveReport } from './move';
