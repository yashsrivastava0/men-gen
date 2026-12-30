/**
 * The secure store of a phone cannot list its names, and iOS may keep its values after the app was removed (shared
 * state rule 6). So the list of names lies in the secure store too, and the first run clears everything on it.
 */
import type { Kept } from './kept';

export const LIST = 'mde.secure-names';
const RAN = 'mde-ran'; // in the ordinary store, which goes when the app is removed

export function withNames(raw: Omit<Kept, 'clear'>): Kept {
  const names = (): string[] => {
    try {
      const list: unknown = JSON.parse(raw.read(LIST) ?? '[]');
      return Array.isArray(list) ? list.filter((n) => typeof n === 'string') : [];
    } catch { return []; }
  };
  const save = (list: string[]) => { if (list.length > 0) raw.write(LIST, JSON.stringify(list)); else raw.remove(LIST); };
  return {
    read: raw.read,
    write(k, text) { if (!names().includes(k)) save([...names(), k]); raw.write(k, text); }, // the name first: a value without a name is never found again
    remove(k) { raw.remove(k); save(names().filter((n) => n !== k)); },
    clear(prefix) { for (const k of names()) if (k.startsWith(prefix)) { raw.remove(k); } save(names().filter((n) => !n.startsWith(prefix))); },
  };
}
export function clearOnFirstRun(ordinary: Kept, secure: Kept): boolean {
  if (ordinary.read(RAN) !== null) return false;
  secure.clear('');
  ordinary.write(RAN, '1');
  return true;
}
