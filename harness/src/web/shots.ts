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

/** Pictures from a simulator or phone, written by src/phone (shots.ts), with the record of its last run beside them. */
const REAL = { ios: 'real-phone-ios.png', android: 'real-phone-android.png' } as const;
const NAMES = { ios: 'iPhone', android: 'Android' } as const;
export const isPhonePicture = (file: string): boolean => Object.values(REAL).includes(file as 'real-phone-ios.png');

interface Kept { say: string; screens: Record<string, { verdict: string; say: string; version: string }> }

export async function phoneShots(paths: { shots: string; state: string }, screen: string): Promise<{ pictures: { url: string; label: string; at: string }[]; say: string }> {
  if (!SCREEN.test(screen)) return { pictures: [], say: '' };
  const record = await readFile(join(paths.state, 'phone-shots.json'), 'utf8').then((t) => JSON.parse(t) as Partial<Record<keyof typeof REAL, Kept>>).catch(() => ({}) as Partial<Record<keyof typeof REAL, Kept>>);
  const pictures: { url: string; label: string; at: string }[] = [];
  const why: string[] = [];
  for (const platform of ['ios', 'android'] as const) {
    const info = await stat(join(paths.shots, screen, REAL[platform])).catch(() => null);
    const run = record[platform];
    const one = run?.screens[screen];
    if (info) pictures.push({ url: `/api/shot/${screen}/${REAL[platform]}`, label: `${NAMES[platform]}${one?.version ? `, app ${one.version}` : ''}`, at: info.mtime.toISOString() });
    else if (run) why.push(`${NAMES[platform]}: did not run. ${one && one.verdict !== 'pass' ? one.say : run.say}`);
  }
  if (!pictures.length && !why.length) why.push('Did not run: no picture from a simulator or a phone yet. "Build and test" under "On my phone" takes them.');
  return { pictures, say: why.join(' ') };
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
