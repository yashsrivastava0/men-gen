/** The lock of a button: a plain flag set in the same tick as the press, one for each button and item (design 3.2, sending once). */
export const lockName = (id: string, about?: string | null): string => (about ? `${id}:${about}` : id);
export function createLocks() {
  const taken = new Set<string>();
  const watchers = new Set<() => void>();
  const tell = () => { for (const w of [...watchers]) w(); };
  return {
    take(name: string): boolean { if (taken.has(name)) return false; taken.add(name); tell(); return true; },
    free(name: string) { if (taken.delete(name)) tell(); },
    busy: (name: string) => taken.has(name),
    subscribe: (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; },
  };
}
