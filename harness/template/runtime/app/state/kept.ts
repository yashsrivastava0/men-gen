/** Where values are kept, and under which key: app, data set, phone slot and user (design 3.2, shared state rule 4). */
export interface Kept { read(key: string): string | null; write(key: string, text: string): void; remove(key: string): void; clear(prefix: string): void }

export function memoryKept(): Kept & { all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    read: (k) => all.get(k) ?? null,
    write: (k, t) => { all.set(k, t); },
    remove: (k) => { all.delete(k); },
    clear: (prefix) => { for (const k of [...all.keys()]) if (k.startsWith(prefix)) all.delete(k); },
  };
}
export interface Place { app: string; data: string; phone: string }
/** Only letters, digits, "." "-" "_": the secure store of a phone accepts nothing else. */
const clean = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, (c) => `_${c.charCodeAt(0).toString(16)}`);
export const prefixOf = (p: Place): string => `mde.${clean(p.app)}.${clean(p.data || 'first')}.${clean(p.phone)}.`;
export const keyOf = (p: Place, user: string | null, name: string): string => `${prefixOf(p)}${user === null ? '-' : `u${clean(user)}`}.${clean(name)}`;

export function readJson(kept: Kept, key: string, onBad: (key: string, why: string) => void): unknown {
  try {
    const text = kept.read(key);
    return text === null ? null : JSON.parse(text);
  } catch (e) {
    onBad(key, String(e));
    return null;
  }
}
