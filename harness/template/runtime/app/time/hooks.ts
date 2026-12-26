/** The React side of internet, the app being open, and the day. */
import { useEffect, useSyncExternalStore } from 'react';
import { runtime } from '../the-runtime';
import { appOpen } from './phone-events';

export const useInternet = (): boolean => useSyncExternalStore(runtime.internet.subscribe, runtime.internet.online, runtime.internet.online);
export const useAppOpen = (): boolean => useSyncExternalStore(appOpen.subscribe, appOpen.get, appOpen.get);
const day = { value: '', watchers: new Set<() => void>() };
const today = () => runtime.clock.today();
/** The day of now; draws again at midnight. */
export function useToday(): string {
  const now = useSyncExternalStore((w) => { day.watchers.add(w); return () => { day.watchers.delete(w); }; }, today, today);
  useEffect(() => runtime.clock.every(30_000, () => { if (day.value !== today()) { day.value = today(); for (const w of [...day.watchers]) w(); } }), []);
  return now;
}
export const awaySince = (moment: string): number => runtime.away.since(moment);
