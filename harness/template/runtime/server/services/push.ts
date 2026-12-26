/** Messages on the phone: into the inbox of the demo user, unless their switch is off. */
import type { People } from '../people';
import type { Generated, Send } from '../types';
import { accept, type Context } from './outbox';

const plain = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export const push = (c: Context, g: Generated, people: People): Send['push'] => async (o) => {
  const spec = g.messages?.find((m) => m.id === o.message);
  if (!spec) return { ok: false, code: 'unknown_message' };
  const person = await people.find(c.tx, o.to);
  if (!person) return { ok: false, code: 'unknown_user' };
  // the book names a switch by its label ("Order confirmed"); it counts when the person has a field of that name (order_confirmed_on)
  const label = plain(spec.switch), field = label && Object.keys(person.row).find((k) => plain(k) === label || plain(k) === `${label}on`);
  if (field && person.row[field] === false) return { ok: false, code: 'switched_off' };
  const words = g.words?.[g.app.languages[0] ?? '']?.[spec.textKey] ?? spec.textKey, values = o.values ?? {};
  return accept(c, 'push', o.to, { message: spec.id, text: words.replace(/\{(\w+)\}/g, (_m, k: string) => String(values[k] ?? '')), values, opens: { route: spec.opens, values } });
};
