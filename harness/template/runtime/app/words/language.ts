/** The app's language, country and time zone: from the phone, or the person's choice. */
import { app } from '@generated/app';
import { getCalendars, getLocales } from 'expo-localization';
import { createStore } from '../moving/store';
import { chooseLanguage } from './fill';

const chosen = createStore<string | null>(null);
let zoneSet: string | null = null;

export function language(): string {
  return chooseLanguage(app.languages, getLocales().map((l) => l.languageTag), chosen.get());
}
export const chooseTheLanguage = (l: string | null) => chosen.set(l);
/** redraws a component when the person changes the language */
export function useLanguage(): string {
  chosen.useValue();
  return language();
}
export const zone = (): string => zoneSet ?? getCalendars()[0]?.timeZone ?? 'UTC';
export const setZone = (z: string | null) => void (zoneSet = z);
