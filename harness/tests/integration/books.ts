/** The sample books, and a temp folder for each test file. They are stand-ins printed by agent 3 (design 2.4, B3). */
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HARNESS_ROOT, listFiles, sha256File } from '../../src/core/index.ts';

const OUTPUTS = join(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-25');

export const BOOKS = {
  boxByBox: join(OUTPUTS, 'run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book'),
  second: join(OUTPUTS, 'run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book'),
  gym: join(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book'),
} as const;

/** A temp folder with its real path (macOS links /var to /private/var, and Metro compares real paths). */
export async function tempFolder(name: string): Promise<{ dir: string; remove(): Promise<void> }> {
  const dir = await realpath(await mkdtemp(join(tmpdir(), `mde-${name}-`)));
  return { dir, remove: () => rm(dir, { recursive: true, force: true }) };
}

/** Path -> sha256 of every file of an app: two of these are equal only when every byte is. */
export async function fingerprintOf(dir: string): Promise<Record<string, string>> {
  const rows = await Promise.all((await listFiles(dir)).map(async (path) => [path, await sha256File(join(dir, path))] as const));
  return Object.fromEntries(rows);
}
