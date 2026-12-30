/** `useLook()`: the colours of the current set, letters, space, corner and motion, by the look's own names. */
import { look } from '@generated/look';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, useColorScheme, useWindowDimensions } from 'react-native';
import type { LookSpec } from '../../contract';
import { createStore } from '../moving/store';

const spec = look as LookSpec;
export interface LookSwitches { dark?: boolean; largeText?: boolean; reducedMotion?: boolean; effects?: boolean }
/** Set by the demo panel and the tests; an unset one follows the phone. */
export const lookSwitches = createStore<LookSwitches>({});
export const switchLook = (o: LookSwitches) => lookSwitches.set((now) => ({ ...now, ...o }));

export interface Look {
  dark: boolean;
  colour: Record<string, string>;
  letters: LookSpec['fonts'];
  space: number;
  corner: number;
  motion: LookSpec['motion'];
  reducedMotion: boolean; // then every motion is shown in its still form
  textScale: number;
  largeText: boolean; // side by side becomes stacked
  effects: boolean; // false: draw the plain fallback
}

const sets = { light: colours('light'), dark: colours('dark') };
function colours(set: 'light' | 'dark'): Record<string, string> {
  return Object.fromEntries(Object.entries(spec.colours).map(([name, pair]) => [name, pair[set]]));
}

export function useLook(): Look {
  const set = lookSwitches.useValue();
  const scheme = useColorScheme();
  const { fontScale } = useWindowDimensions();
  const [still, setStill] = useState(false);
  useEffect(() => {
    let here = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => here && setStill(v)).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      here = false;
      sub.remove();
    };
  }, []);
  const dark = set.dark ?? scheme === 'dark';
  const reducedMotion = set.reducedMotion ?? still;
  const textScale = set.largeText ? Math.max(1.6, fontScale) : fontScale;
  return {
    dark, colour: dark ? sets.dark : sets.light, letters: spec.fonts, space: spec.spacing, corner: spec.corner,
    motion: spec.motion, reducedMotion, textScale, largeText: textScale >= 1.3,
    effects: set.effects ?? !reducedMotion,
  };
}
