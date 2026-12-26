/** What the copy held before a shell command, so changes can be recorded or put back (design 5.3, 5.5). */
import { lstat, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { listFiles, sha256, writeAtomic } from '../../core/index.ts';
import { ToolFail } from './errors.ts';
import { safeWrite } from './guard.ts';
import { recordDelete, recordWrites } from './record.ts';
import type { Session } from './types.ts';

export type Snapshot = Map<string, { bytes: Buffer; sha: string }>;

export async function snapshot(s: Session): Promise<Snapshot> {
  const seen: Snapshot = new Map();
  for (const path of await listFiles(s.copy)) {
    const full = join(s.copy, path);
    if (!(await lstat(full)).isFile()) continue;
    const bytes = await readFile(full);
    seen.set(path, { bytes, sha: sha256(bytes) });
  }
  return seen;
}

/** Leased changes join the recorded list; everything else goes back to what it was. */
export async function settleChanges(s: Session, before: Snapshot): Promise<{ kept: string[]; back: { path: string; why: string }[] }> {
  const kept: string[] = [];
  const back: { path: string; why: string }[] = [];
  const known = [...s.versions];
  const now = await listFiles(s.copy);
  const links = new Set<string>();
  const changed: string[] = [];
  for (const path of now) {
    const full = join(s.copy, path);
    if (!(await lstat(full)).isFile()) {
      if (!before.has(path) && path !== 'node_modules') links.add(path);
      continue;
    }
    if (before.get(path)?.sha !== sha256(await readFile(full))) changed.push(path);
  }
  for (const path of before.keys()) if (!now.includes(path)) changed.push(path);
  for (const path of [...links, ...changed].sort()) {
    const full = join(s.copy, path);
    const old = before.get(path);
    try {
      if (links.has(path)) throw new ToolFail('outside_lease', 'links are not allowed', '');
      await safeWrite(s, path);
      const bytes = await readFile(full).catch(() => null);
      if (bytes && bytes.length > s.deps.config.settings.write.max_bytes) throw new ToolFail('too_large', 'too large', '');
      if (bytes) await recordWrites(s, [{ path, sha256: sha256(bytes) }]);
      else await recordDelete(s, path);
      kept.push(path);
    } catch (error) {
      if (!(error instanceof ToolFail)) throw error;
      if (old) await writeAtomic(full, old.bytes);
      else await rm(full, { force: true });
      back.push({ path, why: error.code });
    }
  }
  s.versions = new Map(known); // the worker has not read what the command wrote
  return { kept, back };
}
