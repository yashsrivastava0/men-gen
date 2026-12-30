/** The message log: what would have been sent. A row is saved with the call that sends it, and handed over after the commit. */
import { newId } from '../ids';
import type { Row, Tx } from '../store/contract';
import type { Sent } from '../types';

export interface Context { tx: Tx; now: string; refused(service: string): string | null }
export async function accept(c: Context, channel: string, to: string, more: Partial<Row>): Promise<Sent> {
  const code = c.refused(channel);
  if (code !== null) return { ok: false, code: code || 'no_answer' };
  const id = newId('msg');
  await c.tx.add('_outbox', { ...more, id, at: c.now, channel, to, state: 'waiting' });
  return { ok: true, id };
}
