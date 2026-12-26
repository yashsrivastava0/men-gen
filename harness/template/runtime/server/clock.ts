/** The server's clock (design 3.2): real time plus an offset, or held until told. Everything on the server asks it. */
import { toMoment, toMs } from './times';

export interface Clock {
  now(): string;
  ms(): number;
  offset(): number;
  held(): boolean;
  set(moment: string): void;
  advance(ms: number): void;
  hold(): void;
  release(): void;
  reset(offsetMs?: number): void;
  /** ends when this much app time has passed; a held clock must be moved */
  sleep(ms: number): Promise<void>;
}
export function createClock(offsetMs = 0): Clock {
  let offset = offsetMs, heldAt: number | null = null;
  let sleepers: { until: number; wake: () => void }[] = [];
  const ms = () => heldAt ?? Date.now() + offset;
  const wake = () => { const due = sleepers.filter((s) => s.until <= ms()); sleepers = sleepers.filter((s) => s.until > ms()); for (const s of due) s.wake(); };
  const move = (to: number) => { if (heldAt === null) offset = to - Date.now(); else heldAt = to; wake(); };
  return {
    ms, now: () => toMoment(ms()), offset: () => ms() - Date.now(), held: () => heldAt !== null,
    set: (moment) => move(toMs(moment)),
    advance: (by) => move(ms() + by),
    hold: () => { heldAt = ms(); },
    release: () => { if (heldAt !== null) { offset = heldAt - Date.now(); heldAt = null; } },
    reset: (to = 0) => { heldAt = null; offset = to; for (const s of sleepers.splice(0)) s.wake(); },
    sleep: (by) => new Promise((resolve) => {
      sleepers.push({ until: ms() + by, wake: resolve });
      const look = () => { wake(); if (sleepers.some((s) => s.wake === resolve)) (setTimeout(look, 50) as unknown as { unref(): void }).unref(); };
      setTimeout(look, Math.min(by, 50));
    }),
  };
}
