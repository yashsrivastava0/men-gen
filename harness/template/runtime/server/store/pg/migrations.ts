/**
 * Brings a database to the newest shape (design 3.8). A PGlite folder is copied before a migration and put back when one
 * fails; on a server, which cannot be copied from here, every waiting migration runs in one transaction.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { StoreError, systemTables } from '../contract';
import type { SqlClient, SqlRunner } from './client';
import { systemSql } from './system';

interface Migration { name: string; text: string; sha256: string }

/** folder '': only in memory */
export async function openMigrated(folder: string, migrationsDir: string, say: (text: string) => void): Promise<PGlite> {
  const all = await readMigrations(migrationsDir);
  const wasThere = folder !== '' && existsSync(folder);
  let client = await start(folder);
  try {
    const pending = await pendingOf(client, all);
    if (!pending.length) return client;
    const before = `${folder}.before-${pending[0]!.name.replace(/\.sql$/, '')}`;
    if (wasThere) {
      await client.close(); // a folder is copied only while nobody has it open
      await rm(before, { recursive: true, force: true });
      await cp(folder, before, { recursive: true });
      client = await start(folder);
    }
    try {
      for (const m of pending) await client.transaction((tx) => apply(tx, m));
    } catch (error) {
      await client.close();
      if (folder) await rm(folder, { recursive: true, force: true });
      if (wasThere) await rename(before, folder);
      throw new StoreError('bad_file', `a change of the database did not work, the data is as it was before: ${error instanceof Error ? error.message : String(error)}`);
    }
    say(`database changes made: ${pending.map((m) => m.name).join(', ')}`);
    return client;
  } catch (error) {
    if (!client.closed) await client.close();
    throw error;
  }
}
const LOCK = 5_405_329; // any number of its own: one starter at a time changes the tables

export async function migrateServer(client: SqlClient, migrationsDir: string, say: (text: string) => void): Promise<void> {
  const all = await readMigrations(migrationsDir);
  const made = await client.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [LOCK]);
    await tx.exec(systemSql(systemTables));
    const pending = await pendingOf(tx, all);
    try {
      for (const m of pending) await apply(tx, m);
    } catch (error) {
      throw new StoreError('bad_file', `a change of the database did not work, the data is as it was before: ${error instanceof Error ? error.message : String(error)}`);
    }
    return pending;
  });
  if (made.length) say(`database changes made: ${made.map((m) => m.name).join(', ')}`);
}
async function apply(tx: SqlRunner, m: Migration): Promise<void> {
  await tx.exec(m.text);
  await tx.query('INSERT INTO "_migrations" ("name", "sha256") VALUES ($1, $2)', [m.name, m.sha256]);
}
async function start(folder: string): Promise<PGlite> {
  if (folder) await mkdir(folder, { recursive: true });
  const client = folder ? new PGlite(folder) : new PGlite();
  await client.waitReady;
  await client.exec(`SET client_min_messages = warning; SET TIME ZONE 'UTC'; ${systemSql(systemTables)}`);
  return client;
}
async function readMigrations(dir: string): Promise<Migration[]> {
  const names = existsSync(dir) ? (await readdir(dir)).filter((n) => /^\d{4}_.*\.sql$/.test(n)).sort() : [];
  if (!names.length) throw new StoreError('bad_file', `the database has no tables: ${dir} holds no migration. Make the backend first`);
  return Promise.all(names.map(async (name) => {
    const text = await readFile(join(dir, name), 'utf8');
    return { name, text, sha256: createHash('sha256').update(text).digest('hex') };
  }));
}
/** A migration that ran is never edited. An older app may open a newer database, because changes only add. */
async function pendingOf(client: SqlRunner, all: Migration[]): Promise<Migration[]> {
  const { rows } = await client.query<{ name: string; sha256: string }>('SELECT "name", "sha256" FROM "_migrations"');
  const done = new Map(rows.map((r) => [r.name, r.sha256]));
  const edited = all.find((m) => done.has(m.name) && done.get(m.name) !== m.sha256);
  if (edited) throw new StoreError('bad_file', `${edited.name} was changed after it ran. Bring it back and write a new migration`);
  return all.filter((m) => !done.has(m.name));
}
