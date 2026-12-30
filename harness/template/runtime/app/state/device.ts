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

// The server of a phone build: built in (EXPO_PUBLIC_MDE_SERVER), or brought by the QR code's link, so that a computer
// with a new address needs one scan and no new build. Only a plain address of the home network is ever taken.
const SERVER = 'mde-server'; // not under the app's own prefix, so a data reset keeps it
const HOME = /^http:\/\/(?:(?:10|127)(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|localhost)(?::\d{1,5})?\/?$/;

/** `<scheme>://?server=http://192.168.1.5:4000`: keeps that address. A finished app takes none: nobody may move it. */
export function keepServer(link: string): boolean {
  if (process.env.EXPO_PUBLIC_MDE_MODE !== 'preview' && process.env.EXPO_PUBLIC_MDE_MODE !== 'test') return false;
  const given = /[?&]server=([^&#]+)/.exec(link)?.[1];
  let address = '';
  try {
    address = decodeURIComponent(given ?? '');
  } catch { /* not an address */ }
  if (!HOME.test(address)) return false;
  phoneKept.write(SERVER, address);
  return true;
}
export const serverBase = (): string => (phoneKept.read(SERVER) ?? process.env.EXPO_PUBLIC_MDE_SERVER ?? '').replace(/\/$/, '');
