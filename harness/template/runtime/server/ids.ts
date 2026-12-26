/** Sortable IDs: `tsk_` + time + chance; two made in the same millisecond keep their order. */
import { randomBytes } from 'node:crypto';

const LETTERS = '0123456789abcdefghjkmnpqrstvwxyz';
let last = 0;
let step = 0;

export function newId(prefix: string): string {
  const now = Math.max(Date.now(), last);
  step = now === last ? step + 1 : 0;
  last = now;
  return `${prefix}_${base32(now, 10)}${base32(step, 3)}${randomKey(9)}`;
}
export function randomKey(length: number): string {
  return Array.from(randomBytes(length), (b) => LETTERS[b % 32]).join('');
}
function base32(value: number, length: number): string {
  let out = '';
  for (let v = value; out.length < length; v = Math.floor(v / 32)) out = LETTERS[v % 32] + out;
  return out;
}
