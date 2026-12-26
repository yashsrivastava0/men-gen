/** Sign-in codes: real chance, shown only in the demo panel and the message log, never in a log line. */
import { randomInt } from 'node:crypto';
import type { Send } from '../types';
import { accept, type Context } from './outbox';

export const code = (c: Context): Send['code'] => async (o) => {
  const digits = Array.from({ length: o.length ?? 6 }, () => randomInt(10)).join('');
  const sent = await accept(c, o.by, o.to, { text: digits, code: digits });
  return sent.ok ? { ...sent, digits } : sent;
};
