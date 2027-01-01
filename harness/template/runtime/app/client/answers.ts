/** The last good answer of every read, for each user, also across restarts; and the order of reads and writes (design 3.2, refresh). */
import type { CallSpec } from '../../contract';
import { type Kept, keyOf, type Place, readJson } from '../state/kept';
import type { AnyResult, Meta, Values } from './call';
import { stable } from './stable';

export interface CallView { value: unknown; loadedAt: string | null; state: 'loading' | 'ready' | 'failed' | 'no_internet'; code: string; refreshing: boolean }
export const FIRST: CallView = { value: null, loadedAt: null, state: 'loading', code: '', refreshing: false };
interface Entry { call: string; values: Values; view: CallView; watchers: Set<() => void>; running: number }
export interface AnswerPorts {
  calls: Record<string, CallSpec>;
  phone: Kept;
  place(): Place;
  user(): string | null;
  online(): boolean;
  now(): string;
  send(call: string, values: Values, meta: Meta): Promise<AnyResult>;
}

export function createAnswers(ports: AnswerPorts) {
  const entries = new Map<string, Entry>();
  const listeners = new Map<string, Set<() => void>>();
  const barrier = new Map<string, number>(); // call -> reads numbered below this are too old
  let order = 0;
  let life = 0; // moves on when the user or the data changes, so old reads write nothing

  const idOf = (call: string, values: Values) => `${call}?${stable(values)}`;
  const keptKey = (id: string) => keyOf(ports.place(), ports.user(), `answer.${id}`);
  const show = (e: Entry, part: Partial<CallView>) => { e.view = { ...e.view, ...part }; for (const w of [...e.watchers]) w(); };
  const entry = (call: string, values: Values): Entry => {
    const id = idOf(call, values);
    const old = entries.get(id);
    if (old) return old;
    const kept = readJson(ports.phone, keptKey(id), () => {}) as { value: unknown; loadedAt: string } | null;
    const view: CallView = kept && typeof kept === 'object' && typeof kept.loadedAt === 'string' ? { ...FIRST, value: kept.value, loadedAt: kept.loadedAt, state: 'ready' } : FIRST;
    const fresh: Entry = { call, values, view, watchers: new Set(), running: 0 };
    entries.set(id, fresh);
    return fresh;
  };

  const read = async (call: string, values: Values, by: Meta['by'] = 'runtime'): Promise<void> => {
    const e = entry(call, values);
    const mine = (e.running = order += 1);
    const born = life;
    show(e, { refreshing: true });
    const r = await ports.send(call, values, { by });
    if (born !== life || e.running !== mine) return; // another user, or a newer read is on its way
    if (mine < (barrier.get(call) ?? 0)) return read(call, values, by); // sent before a write: thrown away, asked again
    if (r.ok) {
      const loadedAt = ports.now();
      show(e, { value: r.value, loadedAt, state: 'ready', code: '', refreshing: false });
      try { ports.phone.write(keptKey(idOf(call, values)), JSON.stringify({ value: r.value, loadedAt })); } catch { /* full storage: the answer stays in memory */ }
    } else {
      show(e, { state: ports.online() ? 'failed' : 'no_internet', code: r.code, refreshing: false });
    }
  };
  const active = (call: string) => [...entries.values()].filter((e) => e.call === call && e.watchers.size > 0);

  return {
    view: (call: string, values: Values): CallView => entry(call, values).view,
    /** Another number when everything was emptied: what stands on the screen has to be read again. */
    life: () => life,
    read,
    watch(call: string, values: Values, w: () => void) {
      const e = entry(call, values);
      e.watchers.add(w);
      // after a change of user the watcher stands at a new entry
      return () => { e.watchers.delete(w); entries.get(idOf(call, values))?.watchers.delete(w); };
    },
    /** Does something in front show this call, asked without values? */
    shown: (call: string): boolean => (entries.get(idOf(call, {}))?.watchers.size ?? 0) > 0,
    /** Everything that shows one of these calls loads it again; screens hear it through `whenLoadAgain`. */
    async loadAgain(...calls: string[]): Promise<void> {
      const reads: Promise<void>[] = [];
      for (const call of new Set(calls)) {
        for (const l of [...(listeners.get(call) ?? [])]) l();
        for (const e of active(call)) reads.push(read(e.call, e.values, 'refresh'));
      }
      await Promise.all(reads);
    },
    whenLoadAgain(call: string, handler: () => void) {
      const set = listeners.get(call) ?? new Set();
      listeners.set(call, set.add(handler));
      return () => { set.delete(handler); };
    },
    /** A write was answered: reads already on their way for these calls are too old. */
    written(calls: string[]) { order += 1; for (const c of calls) barrier.set(c, order); },
    /** Another user, or other data: nothing of the old one stays in memory. Who watches sees `life` move on and reads again. */
    userChanged() {
      life += 1;
      const open = [...entries.values()].filter((e) => e.watchers.size > 0);
      entries.clear();
      for (const e of open) { const n = entry(e.call, e.values); for (const w of e.watchers) n.watchers.add(w); for (const w of n.watchers) w(); }
    },
  };
}
export type Answers = ReturnType<typeof createAnswers>;
