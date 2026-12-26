/** One press, sent once (design 3.2 "Sending once"). What happens after the answer does not depend on the screen still being there. */
import type { CallSpec } from '../../contract';
import type { AnyResult, Meta, Values } from './call';
import { newId } from './call';
import { lockName, type createLocks } from './lock';
import type { createMarks } from './marks';

/** `id` is the testID of the sentence: the button ID plus .done, .<code>, .answer_lost or .no_internet. */
export interface Outcome { ok: boolean; id: string; suffix: string; code: string; value: unknown; about: string | null }
export interface ActionPorts {
  locks: ReturnType<typeof createLocks>;
  marks: ReturnType<typeof createMarks>;
  online(): boolean;
  send(call: string, values: Values, meta: Meta): Promise<AnyResult>;
  log(line: Values): void;
}
export async function runAction(
  ports: ActionPorts,
  o: { spec: CallSpec; id: string; about?: string | null; values: Values; onDone?: (value: never, outcome: Outcome) => void; changed(busy: boolean, outcome: Outcome | null): void },
): Promise<Outcome | null> {
  const name = lockName(o.id, o.about);
  if (!ports.locks.take(name)) return null; // same tick as the press: the second tap is ignored
  const outcome = (ok: boolean, suffix: string, code: string, value: unknown): Outcome => ({ ok, id: `${o.id}.${suffix}`, suffix, code, value, about: o.about ?? null });
  let end: Outcome;
  try {
    o.changed(true, null);
    if (!ports.online()) {
      end = outcome(false, 'no_internet', '', null); // nothing is queued
    } else {
      const values = { ...o.values };
      const keyed = o.spec.repeat === 'key' && o.spec.keyField !== '' && !values[o.spec.keyField];
      if (keyed) values[o.spec.keyField] = ports.marks.markFor(name, o.values);
      const r = await ports.send(o.spec.name, values, { by: 'press', element: o.id, tap: newId('tap') });
      if (r.ok || r.code !== '') ports.marks.clearAnswer(name); // a clear answer: the next try is a new one
      end = r.ok ? outcome(true, 'done', '', r.value) : outcome(false, r.code === '' ? 'answer_lost' : r.code, r.code, r.value);
    }
  } catch (e) {
    ports.log({ level: 'error', kind: 'action', element: o.id, error: String(e) });
    end = outcome(false, 'failed', 'failed', null);
  } finally {
    ports.locks.free(name);
  }
  o.changed(false, end);
  if (end.ok && o.onDone) {
    try { o.onDone(end.value as never, end); } catch (e) { ports.log({ level: 'error', kind: 'action', element: o.id, text: 'onDone broke', error: String(e) }); }
  }
  return end;
}
