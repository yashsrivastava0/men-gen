/** Pictures of screens: shots/<screen>/<file>. Serves only real files inside that folder. */
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { basename, dirname, join, sep } from 'node:path';

const SCREEN = /^[A-Za-z0-9_-]{1,80}$/;
const FILE = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,160}\.(png|jpe?g|webp)$/;
const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

export async function readShot(shotsDir: string, screen: string, file: string): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> } | null> {
  if (!SCREEN.test(screen) || !FILE.test(file) || file.includes('..')) return null;
  try {
    const [root, real] = await Promise.all([realpath(shotsDir), realpath(join(shotsDir, screen, file))]);
    if (!real.startsWith(root + sep)) return null; // a link that leads out
    return { type: TYPES[file.split('.').at(-1)!.toLowerCase()]!, bytes: new Uint8Array(await readFile(real)) };
  } catch {
    return null; // not there: the page shows an empty frame
  }
}

/** The records hold a path; the page needs an address. */
export function shotUrl(shot: string | null): string | null {
  if (!shot) return null;
  const file = basename(shot);
  const screen = basename(dirname(shot));
  return SCREEN.test(screen) && FILE.test(file) ? `/api/shot/${screen}/${encodeURIComponent(file)}` : null;
}

export async function listShots(shotsDir: string, screen: string): Promise<{ file: string; url: string; at: string }[]> {
  if (!SCREEN.test(screen)) return [];
  const names = (await readdir(join(shotsDir, screen)).catch(() => [])).filter((name) => FILE.test(name));
  const rows = await Promise.all(names.map(async (file) => {
    const info = await stat(join(shotsDir, screen, file)).catch(() => null);
    return { file, url: `/api/shot/${screen}/${encodeURIComponent(file)}`, at: info ? info.mtime.toISOString() : '' };
  }));
  return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
}
