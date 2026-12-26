/** Where a phone keeps values: SQLite for the ordinary ones, the secure store for the others. Both answer at once, so guards can wait for them. */
import Storage from 'expo-sqlite/kv-store';
import * as SecureStore from 'expo-secure-store';
import type { Kept } from './kept';

const LIST = 'mde.secure-names'; // the secure store cannot list its names
const names = (): string[] => { try { return JSON.parse(Storage.getItemSync(LIST) ?? '[]') as string[]; } catch { return []; } };

export const phoneKept: Kept = {
  read: (k) => Storage.getItemSync(k),
  write: (k, t) => { Storage.setItemSync(k, t); },
  remove: (k) => { Storage.removeItemSync(k); },
  clear: (prefix) => { for (const k of Storage.getAllKeysSync()) if (k.startsWith(prefix)) Storage.removeItemSync(k); },
};
export const secureKept: Kept = {
  read: (k) => SecureStore.getItem(k),
  write: (k, t) => { SecureStore.setItem(k, t); if (!names().includes(k)) Storage.setItemSync(LIST, JSON.stringify([...names(), k])); },
  remove: (k) => { void SecureStore.deleteItemAsync(k); Storage.setItemSync(LIST, JSON.stringify(names().filter((n) => n !== k))); },
  clear: (prefix) => { for (const k of names()) if (k.startsWith(prefix)) secureKept.remove(k); },
};
/** iOS may keep secure values after the app was removed; the first run clears those of the names we know (shared state rule 6). */
export function firstRun(secureNames: string[]): void {
  if (Storage.getItemSync('mde.ran') !== null) return;
  for (const k of secureNames) void SecureStore.deleteItemAsync(k);
  Storage.setItemSync('mde.ran', '1');
}
export const phoneSlot = (): string => '1';
export const serverBase = (): string => (process.env.EXPO_PUBLIC_MDE_SERVER ?? '').replace(/\/$/, '');
