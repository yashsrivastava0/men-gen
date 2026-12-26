/** Writes backend/generated/schema.ts and the next file of backend/migrations. A written migration is never edited. */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel } from '../contracts/index.ts';
import { canonicalJson, exists, readJson, writeAtomic } from '../core/index.ts';
import { diffShapes, type DiffOptions } from './diff.ts';
import { schemaFile } from './schema-file.ts';
import { EMPTY_SHAPE, shapeOf, type DbShape, type ExtraIndex } from './shape.ts';

export const MIGRATIONS = 'backend/migrations';
const SHAPE = `${MIGRATIONS}/shape.json`; // what the migrations beside it have built
const SCHEMA = 'backend/generated/schema.ts';

export interface MigrateResult {
  status: 'written' | 'nothing' | 'needs-yes' | 'refused';
  migration: string | null; // path inside the app
  files: string[];
  notes: string[];
  asks: string[]; // one question each, for the user
  refused: string[];
}

/** Indexes that backend workers asked for: backend/<area>/indexes.json, a list of { thing, fields, why }. */
export async function extraIndexes(appDir: string): Promise<ExtraIndex[]> {
  const root = join(appDir, 'backend');
  const found: ExtraIndex[] = [];
  for (const entry of (await readdir(root, { withFileTypes: true }).catch(() => [])).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    const path = join(root, entry, 'indexes.json');
    if (await exists(path)) found.push(...(await readJson<ExtraIndex[]>(path)));
  }
  return found;
}

export async function migrate(model: AppModel, appDir: string, o: DiffOptions = {}): Promise<MigrateResult> {
  const before = (await exists(join(appDir, SHAPE))) ? await readJson<DbShape>(join(appDir, SHAPE)) : EMPTY_SHAPE;
  const diff = diffShapes(before, shapeOf(model, await extraIndexes(appDir)), o);
  const result: MigrateResult = { status: 'nothing', migration: null, files: [], notes: diff.notes, asks: diff.asks, refused: diff.refused };
  if (diff.refused.length) return { ...result, status: 'refused' };
  if (diff.asks.length) return { ...result, status: 'needs-yes' };

  const write = async (path: string, text: string): Promise<void> => { await writeAtomic(join(appDir, path), text); result.files.push(path); };
  if (diff.sql.length) {
    const names = (await readdir(join(appDir, MIGRATIONS)).catch(() => [])).filter((n) => /^\d{4}_.*\.sql$/.test(n)).sort();
    const number = Number(names.at(-1)?.slice(0, 4) ?? 0) + 1;
    const name = `${String(number).padStart(4, '0')}_${number === 1 ? 'first' : `model_${model.model_version}`}.sql`;
    result.migration = `${MIGRATIONS}/${name}`;
    result.status = 'written';
    await write(result.migration, `-- Made by code from the app model. Never edit it after it ran; write a new one.\n${diff.sql.join('\n')}\n`);
  }
  await write(SHAPE, canonicalJson(diff.shape));
  await write(SCHEMA, schemaFile(diff.shape));
  return result;
}
