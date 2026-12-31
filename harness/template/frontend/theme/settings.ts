/**
 * What the phone (or a preview switch) asks of the look: dark, larger text, less motion, effects.
 * A tiny store with no import from the runtime, so the runtime's switches may call `setLookSettings` (design 3.2, 3.3).
 */
import * as Device from 'expo-device';
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { Uniwind } from 'uniwind';

export type EffectsLevel = 'full' | 'light' | 'none';

export interface LookSettings {
  /** null: as the phone is set */
  dark: boolean | null;
  /** 1 to 2; multiplies every text of the app, on top of what the phone does itself */
  textScale: number;
  /** null: as the phone is set */
  reducedMotion: boolean | null;
  effects: EffectsLevel;
}

/** A phone with about 3 GB of memory or less is taken as slow. It is a guess by the size, not a measurement. */
const slow = (Device.totalMemory ?? Infinity) < 3.5e9;
let forced: LookSettings = { dark: null, textScale: 1, reducedMotion: null, effects: Platform.OS === 'web' || slow ? 'light' : 'full' };
let phoneReducesMotion = false;
let snapshot = { ...forced, phoneReducesMotion };
const listeners = new Set<() => void>();

function changed(): void {
  snapshot = { ...forced, phoneReducesMotion };
  for (const listener of [...listeners]) listener();
}

/** Changes only the named settings. The class names (Uniwind) follow the same switch, so both ways of styling agree. */
export function setLookSettings(next: Partial<LookSettings>): void {
  const before = forced;
  forced = { ...forced, ...next, textScale: Math.min(2, Math.max(1, next.textScale ?? forced.textScale)) };
  if (before.dark !== forced.dark) Uniwind.setTheme(forced.dark === null ? 'system' : forced.dark ? 'dark' : 'light');
  changed();
}

export const getLookSettings = (): LookSettings => forced;

/** True when motion must be left out; safe to ask outside a component. */
export const motionIsReduced = (): boolean => forced.reducedMotion ?? phoneReducesMotion;

let watching = false;
function startWatchingThePhone(): void {
  if (watching) return;
  watching = true;
  const heard = (on: boolean) => {
    if (on === phoneReducesMotion) return;
    phoneReducesMotion = on;
    changed();
  };
  AccessibilityInfo.isReduceMotionEnabled().then(heard, () => heard(false)); // not known: motion stays on
  AccessibilityInfo.addEventListener('reduceMotionChanged', heard);
}

function follow(listener: () => void): () => void {
  startWatchingThePhone();
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useLookSettings(): LookSettings & { phoneReducesMotion: boolean } {
  return useSyncExternalStore(follow, () => snapshot, () => snapshot);
}
