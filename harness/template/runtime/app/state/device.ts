/** Where a phone keeps values: SQLite for the ordinary ones, the secure store for the others. Both answer at once, so guards can wait for them. */
import Storage from 'expo-sqlite/kv-store';
import * as SecureStore from 'expo-secure-store';
import type { Kept } from './kept';
import { clearOnFirstRun, withNames } from './secure-names';

export const phoneKept: Kept = {
  read: (k) => Storage.getItemSync(k),
  write: (k, t) => { Storage.setItemSync(k, t); },
  remove: (k) => { Storage.removeItemSync(k); },
  clear: (prefix) => { for (const k of Storage.getAllKeysSync()) if (k.startsWith(prefix)) Storage.removeItemSync(k); },
};
/** Removing writes an empty text: the store deletes only later, and that could take away a value written just after. */
export const secureKept: Kept = withNames({
  read: (k) => SecureStore.getItem(k) || null,
  write: (k, t) => { SecureStore.setItem(k, t); },
  remove: (k) => { SecureStore.setItem(k, ''); },
});
export const firstRun = (): void => { clearOnFirstRun(phoneKept, secureKept); };
export const phoneSlot = (): string => '1';
export const serverBase = (): string => (process.env.EXPO_PUBLIC_MDE_SERVER ?? '').replace(/\/$/, '');
