/** Shared values: get, set, empty, and when each one is emptied (design 3.2 "Shared state"). No React here. */
import type { SharedSpec } from '../../contract';
import { keepWhatFits } from './fits';
import { type Kept, keyOf, type Place, readJson } from './kept';

type Value = Record<string, unknown>;
export type EmptyEvent = SharedSpec['emptyOn'][number];
/** The rules worker's file shared/rules/state-keep.ts, for what the book says in a sentence. */
export type KeepRules = Record<string, (value: never, ctx: KeepContext) => 'keep' | 'empty'>;
export interface KeepContext { event: EmptyEvent | 'read' | 'time'; now: string; user: string | null; call?: string }
export interface SharedPorts {
  specs: Record<string, SharedSpec>;
  phone: Kept;
  secure: Kept;
  place(): Place;
  user(): string | null;
  now(): string;
  keep?: KeepRules;
  log(line: Record<string, unknown>): void;
}

export function createShared(ports: SharedPorts) {
  const { specs } = ports;
  const values = new Map<string, Value>();
  const watchers = new Map<string, Set<() => void>>();
  let ready = false;

  const spec = (name: string): SharedSpec => {
    const s = specs[name];
    if (!s) throw new Error(`There is no shared value "${name}". The shared values are: ${Object.keys(specs).join(', ')}.`);
    return s;
  };
  const store = (s: SharedSpec): Kept | null => (s.keptIn === 'phone' ? ports.phone : s.keptIn === 'secure' ? ports.secure : null);
  const key = (s: SharedSpec) => keyOf(ports.place(), s.owner === 'user' ? ports.user() : null, `shared.${s.name}`);
  const tell = (name: string) => { for (const w of [...(watchers.get(name) ?? [])]) w(); };
  const save = (s: SharedSpec) => {
    const to = store(s);
    if (!to) return;
    const value = values.get(s.name);
    try {
      if (value) to.write(key(s), JSON.stringify(value)); else to.remove(key(s));
    } catch (e) {
      ports.log({ kind: 'storage', shared: s.name, error: String(e) });
    }
  };
  const put = (s: SharedSpec, value: Value | null) => {
    if (value) values.set(s.name, value); else if (!values.delete(s.name)) return;
    save(s);
    tell(s.name);
  };
  const kept = (s: SharedSpec, value: Value, event: KeepContext['event'], call?: string): boolean => {
    const rule = ports.keep?.[s.name];
    if (!rule) return true;
    try {
      return rule(value as never, { event, now: ports.now(), user: ports.user(), ...(call ? { call } : {}) }) === 'keep';
    } catch (e) {
      ports.log({ kind: 'error', where: `state-keep ${s.name}`, error: String(e) });
      return true;
    }
  };
  /** Reads what is stored for the user of now. Runs before any guard or screen. */
  const load = () => {
    for (const s of Object.values(specs)) {
      const from = store(s);
      if (!from) { if (s.owner === 'user' && ready) { values.delete(s.name); tell(s.name); } continue; }
      const bad = (why: unknown) => ports.log({ kind: 'storage', shared: s.name, dropped: why });
      const { value, dropped } = keepWhatFits(s, readJson(from, key(s), (_k, why) => bad(why)));
      if (dropped.length > 0) bad(dropped);
      if (value && kept(s, value, 'read')) values.set(s.name, value); else values.delete(s.name);
      if (value === null && dropped.length > 0) from.remove(key(s));
      tell(s.name);
    }
    ready = true;
  };

  return {
    load,
    isReady: () => ready,
    names: () => Object.keys(specs),
    get: (name: string): Value | null => { spec(name); return values.get(name) ?? null; },
    /** Only the named fields change; null clears one. */
    set(name: string, part: Value) {
      const s = spec(name);
      if (s.keptIn === 'fixed') { ports.log({ kind: 'error', where: `shared.${name}.set`, error: 'this value is fixed' }); return; }
      const nextValue: Value = { ...values.get(name) };
      for (const [k, v] of Object.entries(part)) {
        if (!s.fields[k]) { ports.log({ kind: 'error', where: `shared.${name}.set`, error: `there is no field "${k}"` }); continue; }
        if (v === undefined) continue;
        nextValue[k] = v;
      }
      put(s, Object.values(nextValue).some((v) => v !== null) ? nextValue : null);
    },
    empty: (name: string) => put(spec(name), null),
    subscribe(name: string, w: () => void) {
      const set = watchers.get(name) ?? new Set();
      watchers.set(name, set.add(w));
      return () => { set.delete(w); };
    },
    /** Something happened: empty what its settings, or the rules worker's function, say. `names` narrows it to one screen's values. */
    happened(event: EmptyEvent, o: { call?: string; names?: string[] } = {}) {
      for (const s of Object.values(specs)) {
        if (o.names && !o.names.includes(s.name)) continue;
        const value = values.get(s.name);
        if (!value) continue;
        const rule = ports.keep?.[s.name];
        if (rule ? !kept(s, value, event, o.call) : s.emptyOn.includes(event) && event !== 'call_ok') put(s, null);
      }
    },
    /** The user changed: values of the old user leave the memory; the new user's stored ones are read. */
    userChanged: () => load(),
    /** Written again when the app goes to the background. */
    flush() { for (const s of Object.values(specs)) if (values.has(s.name)) save(s); },
    /** Starting state of a test, and fixed values. */
    seed(name: string, value: Value) { put(spec(name), value); },
  };
}
export type SharedStore = ReturnType<typeof createShared>;
