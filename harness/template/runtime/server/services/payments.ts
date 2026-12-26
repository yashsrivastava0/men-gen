/** Payments: a real row marked as demo, one charge for each key. No money moves. */
import type { Send } from '../types';
import type { Context } from './outbox';

export const payment = (c: Context): Send['payment'] => async (o) => {
  const before = await c.tx.get('_payments', o.key);
  if (before) return { ok: true, id: before.id };
  const refused = c.refused('payment');
  if (refused !== null) return { ok: false, code: refused || 'no_answer' };
  await c.tx.add('_payments', { id: o.key, amount: o.amount, currency: o.currency, about: o.about ?? null, state: 'paid_demo', at: c.now });
  return { ok: true, id: o.key };
};
/** Signing in with another company: a pretend account. */
export const social = (c: Context): Send['social'] => async (o) => {
  const refused = c.refused('social');
  if (refused !== null) return { ok: false, code: refused || 'no_answer' };
  return { ok: true, account: { id: `${o.provider}-demo`, name: 'Demo Person', email: 'demo@example.com' } };
};
