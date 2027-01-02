/** The app's only source of time (design 3.2 "The clock"): real time plus an offset, or held and moved by a test. */
export interface TimerPorts { realNow(): number; setTimer(fn: () => void, ms: number): unknown; clearTimer(id: unknown): void }
export type Stop = () => void;
interface Timer { id: number; due: number; every: number; fn: () => void; real: unknown }

export const toMoment = (ms: number): string => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

export function dayIn(ms: number, zone?: string): string {
  const d = new Date(ms);
  if (zone) {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  }
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function createClock(ports: TimerPorts) {
  let offset = 0; // app time minus real time while running
  let heldAt: number | null = null;
  let serverSkew = 0; // server time minus app time
  let next = 1;
  const timers = new Map<number, Timer>();
  const jumps = new Set<() => void>();
  const ms = () => heldAt ?? ports.realNow() + offset;

  const disarm = (t: Timer) => { if (t.real !== null) ports.clearTimer(t.real); t.real = null; };
  const arm = (t: Timer) => {
    disarm(t);
    if (heldAt === null) t.real = ports.setTimer(() => { t.real = null; fire(t); }, Math.max(0, t.due - ms()));
  };
  const fire = (t: Timer) => {
    if (!timers.has(t.id)) return;
    if (t.every > 0) { t.due = Math.max(t.due + t.every, ms() + (heldAt === null ? 1 : 0)); arm(t); } else timers.delete(t.id);
    t.fn();
  };
  const add = (wait: number, every: number, fn: () => void): Stop => {
    const t: Timer = { id: next++, due: ms() + Math.max(0, wait), every, fn, real: null };
    timers.set(t.id, t);
    arm(t);
    return () => { disarm(t); timers.delete(t.id); };
  };
  const rearm = () => { for (const t of timers.values()) arm(t); };
  const firstDue = (until: number) => [...timers.values()].filter((t) => t.due <= until).sort((a, b) => a.due - b.due || a.id - b.id)[0];

  return {
    ms,
    now: () => toMoment(ms()),
    serverNow: () => toMoment(ms() + serverSkew),
    today: (zone?: string) => dayIn(ms(), zone),
    after: (wait: number, fn: () => void): Stop => add(wait, 0, fn),
    every: (wait: number, fn: () => void): Stop => add(wait, Math.max(1, wait), fn),
    isHeld: () => heldAt !== null,
    hold() { if (heldAt === null) { heldAt = ms(); for (const t of timers.values()) disarm(t); } },
    release() { if (heldAt !== null) { offset = heldAt - ports.realNow(); heldAt = null; rearm(); } },
    set(moment: string) {
      const to = Date.parse(moment);
      if (Number.isNaN(to)) throw new Error(`The clock cannot be set to "${moment}". Give a moment like 2027-04-20T08:00:00Z.`);
      if (heldAt !== null) heldAt = to; else { offset = to - ports.realNow(); rearm(); }
      for (const fn of [...jumps]) fn();
    },
    /** Told when the clock is set, not when time simply passes. */
    onJump(fn: () => void): Stop { jumps.add(fn); return () => { jumps.delete(fn); }; },
    /** Goes from one due timer to the next, and waits for idle between them (rule 3). */
    async advance(by: number, settle: () => Promise<unknown> = async () => {}) {
      const wasHeld = heldAt !== null;
      if (!wasHeld) { heldAt = ms(); for (const t of timers.values()) disarm(t); }
      const until = (heldAt ?? 0) + by;
      for (let t = firstDue(until); t; t = firstDue(until)) {
        heldAt = Math.max(heldAt ?? 0, t.due);
        fire(t);
        await settle();
      }
      heldAt = until;
      if (!wasHeld) { offset = heldAt - ports.realNow(); heldAt = null; rearm(); }
    },
    /** Every answer carries the server's time, so we know how wrong the phone is (calls, rule 9). */
    learnServerTime(moment: string) { const t = Date.parse(moment); if (!Number.isNaN(t)) serverSkew = t - ms(); },
    waiting: () => timers.size,
  };
}
export type Clock = ReturnType<typeof createClock>;

/** Timers a screen starts end with that screen: the shell enters a scope when a screen opens and leaves it when it closes. */
export function createScopes(clock: Pick<Clock, 'after' | 'every'>) {
  const open: { stops: Set<Stop> }[] = [];
  const own = (start: (done: () => void) => Stop): Stop => {
    const scope = open[open.length - 1];
    const stop: Stop = start(() => scope?.stops.delete(end));
    const end: Stop = () => { stop(); scope?.stops.delete(end); };
    scope?.stops.add(end);
    return end;
  };
  return {
    enter(): Stop {
      const scope = { stops: new Set<Stop>() };
      open.push(scope);
      return () => { for (const s of [...scope.stops]) s(); const at = open.indexOf(scope); if (at >= 0) open.splice(at, 1); };
    },
    after: (ms: number, fn: () => void) => own((done) => clock.after(ms, () => { done(); fn(); })),
    every: (ms: number, fn: () => void) => own(() => clock.every(ms, fn)),
    /** For a ready part, which calls it off itself when it goes: a list lives on under another page, whose end is not its own. */
    lasting: (ms: number, fn: () => void): Stop => clock.after(ms, fn),
  };
}
