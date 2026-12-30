/** Shared values that a call fills (`filledBy`): when they are asked for again, and which answers may still fill them (design 3.2, `reloadOn`). */
import type { CallSpec, SharedSpec } from '../../contract';
import type { Clock } from '../time/clock-core';

type Values = Record<string, unknown>;
type When = 'app_open' | 'online' | 'foreground';
export interface RefillPorts {
  specs: Record<string, SharedSpec>;
  calls: Record<string, CallSpec>;
  clock: Pick<Clock, 'every'>;
  user(): string | null;
  online(): boolean;
  open(): boolean;
  /** A screen in front already reads this call without values: its answer fills the shared value too. */
  shown(call: string): boolean;
  set(name: string, value: Values): void;
  send(call: string): Promise<unknown>;
  log(line: Values): void;
}
const isObject = (v: unknown): v is Values => typeof v === 'object' && v !== null && !Array.isArray(v);

export function createRefill(p: RefillPorts) {
  let order = 0;
  const tooOld = new Map<string, number>(); // call -> answers of a call sent before this number are ignored
  const guess = Object.keys(p.calls).find((n) => /^get_?me$/i.test(n)); // only when the book's data names no call for `me`
  const filler = (s: SharedSpec): string | undefined => s.filledBy ?? (s.name === 'me' ? guess : undefined);
  const list = Object.values(p.specs).filter((s) => filler(s) !== undefined);

  const may = (name: string): boolean => {
    const call = p.calls[name];
    if (!call || !p.online()) return false;
    if (call.signIn && p.user() === null) return false;
    if (call.pathFields.length === 0) return true;
    p.log({ level: 'error', kind: 'shared', text: `the call ${name} cannot fill a shared value: it needs ${call.pathFields.join(', ')}` });
    return false;
  };
  const ask = async (which: SharedSpec[]): Promise<void> => {
    const names = [...new Set(which.map((s) => filler(s) as string))].filter((n) => !p.shown(n) && may(n));
    await Promise.all(names.map((n) => p.send(n)));
  };

  return {
    /** A number for each call sent, so an older answer is known as older. */
    sending: () => (order += 1),
    /** Any good answer of a call may fill the shared values it belongs to. */
    take(call: CallSpec, value: unknown, sentAt: number) {
      if (!isObject(value) || sentAt < (tooOld.get(call.name) ?? 0)) return;
      for (const s of Object.values(p.specs)) {
        const own = value[s.name];
        const from = filler(s) === call.name ? (isObject(own) ? own : value) : s.name === 'me' && isObject(own) ? own : null;
        if (!from || (s.owner === 'user' && p.user() === null)) continue;
        const part = Object.fromEntries(Object.entries(from).filter(([k]) => s.fields[k]));
        if (Object.keys(part).length > 0) p.set(s.name, part);
      }
    },
    happened: (when: When) => ask(list.filter((s) => s.reloadOn.includes(when))),
    /** Another person signed in: `me`, and everything of a person that is read when the app opens. */
    signedIn: () => ask(list.filter((s) => s.name === 'me' || (s.owner === 'user' && s.reloadOn.includes('app_open')))),
    /** These calls load again, so what they fill does too. */
    calls: (names: string[]) => ask(list.filter((s) => names.includes(filler(s) as string))),
    /** A write went well: older answers no longer count, and what it touches is asked again. */
    written(call: CallSpec) {
      const hit = list.filter((s) => call.reloads.includes(filler(s) as string) || (s.reloadOn.includes('call_ok') && (s.reloadAfter ?? []).includes(call.name)));
      order += 1;
      for (const s of hit) tooOld.set(filler(s) as string, order);
      return ask(hit);
    },
    /** `every`: only while the app is open. Returns the function that stops it. */
    start() {
      const stops = list.filter((s) => s.reloadOn.includes('every') && (s.everyMinutes ?? 0) > 0)
        .map((s) => p.clock.every((s.everyMinutes as number) * 60_000, () => { if (p.open()) void ask([s]); }));
      return () => { for (const stop of stops) stop(); };
    },
  };
}
export type Refill = ReturnType<typeof createRefill>;
