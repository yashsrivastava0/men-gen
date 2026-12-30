/** The React side of internet, the app being open, and the day. */
import { useSyncExternalStore } from 'react';
import { runtime } from '../the-runtime';
import { appOpen } from './phone-events';

export const useInternet = (): boolean => useSyncExternalStore(runtime.internet.subscribe, runtime.internet.online, runtime.internet.online);
export const useAppOpen = (): boolean => useSyncExternalStore(appOpen.subscribe, appOpen.get, appOpen.get);
/** The day of now; draws again at midnight. */
export const useToday = (): string => useSyncExternalStore(runtime.day.subscribe, runtime.day.today, runtime.day.today);
export const awaySince = (moment: string): number => runtime.away.since(moment);
