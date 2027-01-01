/**
 * Sign-in codes. The server keeps each code it sends, with its time, so a handler can check one, tell an old one and limit
 * how many are sent: no app needs a table of its own for them. In the preview a code is real chance, shown only in the demo
 * panel and the message log, never in a log line. In test mode it is the first digits of 123456…, so a test can type it.
 */
import { randomInt } from 'node:crypto';
import { newId } from '../ids';
import { toMoment, toMs } from '../times';
import type { Send } from '../types';
import { accept, type Context } from './outbox';

const MINUTES = 10;
/** One key for one person's address: an email without its capitals, a phone number without its spaces and marks. */
const address = (to: string): string => (to.includes('@') ? to.trim().toLowerCase() : to.replace(/[\s().-]/g, ''));
const before = (now: string, minutes: number): string => toMoment(toMs(now) - minutes * 60_000);

export const code = (c: Context, known: boolean): Send['code'] => async (o) => {
  const length = o.length ?? 6;
  const digits = known ? '1234567890'.repeat(3).slice(0, length) : Array.from({ length }, () => randomInt(10)).join('');
  const sent = await accept(c, o.by, o.to, { text: digits, code: digits });
  if (!sent.ok) return sent;
  const to = address(o.to);
  await c.tx.add('_codes', { id: newId('code'), to, digits, at: c.now, n: (await c.tx.count('_codes', { to })) + 1, wrong: 0, used: false });
  return { ...sent, digits };
};

export const codesSent = (c: Context): Send['codesSent'] => ({ to, minutes = MINUTES }) =>
  c.tx.count('_codes', { to: address(to), at: { gt: before(c.now, minutes) } });

/** Only the newest code of an address counts, and only once. A wrong try is counted; `fail(…, { keep: true })` keeps it. */
export const checkCode = (c: Context): Send['checkCode'] => async ({ to, code: typed, minutes = MINUTES, tries }) => {
  const newest = (await c.tx.list('_codes', { where: { to: address(to) }, order: ['-n'], limit: 1 })).rows[0];
  if (!newest || newest.used) return 'wrong';
  const wrong = Number(newest.wrong ?? 0);
  if (tries && wrong >= tries) return 'too_many';
  if (String(newest.digits) !== String(typed ?? '').trim()) {
    await c.tx.change('_codes', newest.id, { wrong: wrong + 1 });
    return 'wrong';
  }
  if (String(newest.at) <= before(c.now, minutes)) return 'expired';
  await c.tx.change('_codes', newest.id, { used: true });
  return 'ok';
};
