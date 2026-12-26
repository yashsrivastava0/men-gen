/** The lock of a button: a plain flag set in the same tick as the press, one for each button and item (design 3.2, sending once). */
export const lockName = (id: string, about?: string | null): string => (about ? `${id}:${about}` : id);
export function createLocks() {
  const taken = new Set<string>();
  return {
    take(name: string): boolean { if (taken.has(name)) return false; taken.add(name); return true; },
    free(name: string) { taken.delete(name); },
    busy: (name: string) => taken.has(name),
  };
}
