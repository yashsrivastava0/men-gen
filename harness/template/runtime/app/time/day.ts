/** The day of now, and a call to everyone who shows it when midnight passes or the clock is moved (the clock, rule 6). */
import type { Clock } from './clock-core';

export function createDay(clock: Pick<Clock, 'ms' | 'today' | 'after' | 'onJump'>) {
  const watchers = new Set<() => void>();
  let shown = clock.today();
  let stop: (() => void) | null = null;
  const plan = () => {
    stop?.();
    const midnight = new Date(clock.ms());
    midnight.setHours(24, 0, 0, 0); // the phone's zone; right on days with 23 or 25 hours too
    stop = clock.after(midnight.getTime() - clock.ms(), check);
  };
  const check = () => {
    if (watchers.size > 0) plan();
    const now = clock.today();
    if (now === shown) return;
    shown = now;
    for (const w of [...watchers]) w();
  };
  clock.onJump(check);
  return {
    today: () => clock.today(),
    /** Also asked when the app comes back into sight: a sleeping phone runs no timers. */
    check,
    subscribe(w: () => void) {
      watchers.add(w);
      if (watchers.size === 1) { shown = clock.today(); plan(); }
      return () => { watchers.delete(w); if (watchers.size === 0) { stop?.(); stop = null; } };
    },
  };
}
