/**
 * What changed since this page first saw the list of files. The first list is the baseline: a path that
 * comes later is new, one with another time or size is changed. Opening a file takes its mark away.
 */
import type { StudioFile } from '../../../src/studio/types.ts';
import { ancestors } from './tree.ts';

export type Mark = 'N' | 'M';
interface Stamp { mtime: number; size: number }

export interface Watch {
  /** what the person has seen of each file; null before the first list */
  known: ReadonlyMap<string, Stamp> | null;
  /** the list before this one */
  last: ReadonlyMap<string, Stamp>;
}

export const noWatch: Watch = { known: null, last: new Map() };

const stamps = (files: readonly StudioFile[]) => new Map(files.map((f) => [f.path, { mtime: f.mtime, size: f.size }]));
const same = (a: Stamp | undefined, b: Stamp): boolean => a !== undefined && a.mtime === b.mtime && a.size === b.size;

/** Takes a new list. `fresh`: the files that are new or different since the list before. */
export function observe(watch: Watch, files: readonly StudioFile[]): { watch: Watch; fresh: StudioFile[] } {
  const now = stamps(files);
  if (!watch.known) return { watch: { known: now, last: now }, fresh: [] };
  const fresh = files.filter((f) => !same(watch.last.get(f.path), f));
  return { watch: { known: watch.known, last: now }, fresh };
}

export function marksOf(watch: Watch): Map<string, Mark> {
  const marks = new Map<string, Mark>();
  if (!watch.known) return marks;
  for (const [path, stamp] of watch.last) {
    const seen = watch.known.get(path);
    if (!seen) marks.set(path, 'N');
    else if (!same(seen, stamp)) marks.set(path, 'M');
  }
  return marks;
}

export function acknowledge(watch: Watch, path: string): Watch {
  const stamp = watch.last.get(path);
  if (!watch.known || !stamp || same(watch.known.get(path), stamp)) return watch;
  return { ...watch, known: new Map(watch.known).set(path, stamp) };
}

/** the folders that hold a marked file */
export const markedFolders = (marks: ReadonlyMap<string, Mark>): Set<string> => new Set([...marks.keys()].flatMap(ancestors));

export const isSource = (path: string): boolean => /\.(tsx?|json|css)$/i.test(path);

/** the source file written last; what Follow opens */
export function newestSource(files: readonly StudioFile[]): StudioFile | null {
  return files.filter((f) => isSource(f.path)).reduce<StudioFile | null>((best, f) => (!best || f.mtime > best.mtime ? f : best), null);
}

/** a file worth showing when nothing is open: a screen of the app before the plumbing */
export function pickEntry(files: readonly StudioFile[]): string | null {
  const paths = files.map((f) => f.path).filter(isSource).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const wanted = [/^frontend\/screens\/.*\.tsx$/, /^app\/index\.tsx$/, /(^|\/)App\.tsx$/, /^app\/.*\.tsx$/, /^frontend\/.*\.tsx$/, /\.tsx$/, /\.ts$/, /./];
  for (const want of wanted) {
    const found = paths.find((p) => want.test(p));
    if (found) return found;
  }
  return null;
}
