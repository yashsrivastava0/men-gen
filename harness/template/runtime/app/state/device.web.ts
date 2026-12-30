/** The web stand-in of the phone's storage: the browser's. `?phone=2` is a second pretend phone (shared state rule 5). */
import { type Kept, memoryKept } from './kept';

function browserKept(): Kept {
  try {
    const s = window.localStorage;
    s.setItem('mde.try', '1');
    s.removeItem('mde.try');
    return {
      read: (k) => s.getItem(k),
      write: (k, t) => { s.setItem(k, t); },
      remove: (k) => { s.removeItem(k); },
      clear: (prefix) => { for (const k of Object.keys(s)) if (k.startsWith(prefix)) s.removeItem(k); },
    };
  } catch {
    return memoryKept(); // the page is written on the server, or the browser refuses storage
  }
}
export const phoneKept: Kept = browserKept();
export const secureKept: Kept = {
  read: (k) => phoneKept.read(`${k}!s`), write: (k, t) => { phoneKept.write(`${k}!s`, t); },
  remove: (k) => { phoneKept.remove(`${k}!s`); }, clear: (prefix) => { phoneKept.clear(prefix); },
};
export function firstRun(): void { /* a browser has nothing left over from another install */ }

/** The slot stays for this tab: a jump inside the app drops the question from the address. */
export const phoneSlot = (() => {
  let slot = '1';
  try {
    slot = new URLSearchParams(window.location.search).get('phone') ?? window.sessionStorage.getItem('mde.phone') ?? '1';
    window.sessionStorage.setItem('mde.phone', slot);
  } catch { /* no browser window */ }
  return () => slot;
})();
export const serverBase = (): string => ''; // the same origin
export const keepServer = (_link: string): boolean => false; // the page came from the server it talks to
