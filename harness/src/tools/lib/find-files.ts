/** Lists the files below a path that this worker may read, sorted. Links are left out. */
import { lstat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import picomatch from 'picomatch';
import { listFiles } from '../../core/index.ts';
import { fail } from './errors.ts';
import { isHidden, isSecret, safeRead } from './guard.ts';
import type { Session } from './types.ts';

export async function readableFiles(s: Session, path: unknown): Promise<{ path: string; full: string }[]> {
  const whole = path === undefined || path === '' || path === '.' || path === './';
  const root = whole ? { path: '', full: s.copy, exists: true } : await safeRead(s, path);
  if (!root.exists) {
    const same = await sameName(s, root.path);
    if (same) return [same];
    fail('not_found', `there is no ${root.path}`, 'Leave path out to search the whole app.');
  }
  const info = await lstat(root.full);
  if (info.isFile()) return [{ path: root.path, full: root.full }];
  const library = root.path.startsWith('node_modules');
  const found: { path: string; full: string }[] = [];
  for (const file of await listFiles(root.full)) {
    const at = root.path ? `${root.path}/${file}` : file;
    if (isSecret(at) || at.startsWith('.')) continue;
    if (library ? !/\.d\.[cm]?ts$/.test(at) : !at.startsWith('inputs/') && isHidden(s, at)) continue;
    const full = join(root.full, file);
    if ((await lstat(full)).isFile()) found.push({ path: at, full });
  }
  return found;
}

/** A file asked for in the wrong folder, such as a ready part under the kit: the one file of the app that has this name. */
export async function sameName(s: Session, path: string): Promise<{ path: string; full: string } | null> {
  const name = basename(path);
  if (path.startsWith('node_modules/') || !name.includes('.')) return null;
  const all = (await readableFiles(s, undefined)).filter((file) => basename(file.path) === name);
  return all.length === 1 ? all[0]! : null;
}

/** A pattern without a slash is matched against the file name in any folder. */
export function matcher(pattern: string): (path: string) => boolean {
  const clean = pattern.replace(/^\.?\//, '');
  return picomatch(clean, { dot: true, nocase: true, basename: !clean.includes('/') });
}
