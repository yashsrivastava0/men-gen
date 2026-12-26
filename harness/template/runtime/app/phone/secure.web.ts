/** Web stand-in for the safe store: the browser's storage. Preview only; a browser has no safe place. */
import { safely, yes } from './types';

const name = (key: string) => `mde.secure.${key}`;
export const secure = {
  get: (key: string) => safely<string | null>(async () => yes(localStorage.getItem(name(key)))),
  set: (key: string, value: string) => safely<null>(async () => {
    localStorage.setItem(name(key), value);
    return yes(null);
  }),
  remove: (key: string) => safely<null>(async () => {
    localStorage.removeItem(name(key));
    return yes(null);
  }),
};
