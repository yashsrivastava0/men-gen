/**
 * What lies under the phone's clock. A screen with a coloured band at its top says so here, and the shell gives the
 * clock and the signs beside it letters that can be read there. Kept by screen, because main places stay open together.
 */
import { useSyncExternalStore } from 'react';

const tops = new Map<string, 'light' | 'dark'>();
const watchers = new Set<() => void>();

export function sayTop(screen: string, under: 'light' | 'dark' | null): void {
  if ((tops.get(screen) ?? null) === under) return;
  if (under) tops.set(screen, under); else tops.delete(screen);
  for (const watcher of [...watchers]) watcher();
}
const watch = (watcher: () => void): (() => void) => { watchers.add(watcher); return () => watchers.delete(watcher); };
/** null: the ground of the look */
export const useTop = (screen: string): 'light' | 'dark' | null => useSyncExternalStore(watch, () => tops.get(screen) ?? null, () => null);
