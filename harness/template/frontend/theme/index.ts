/**
 * @theme: the look of this app, ready to use. `values.ts` is made by code from the app model; light or dark is as the
 * phone is set, or as a preview switch says. Class names (`bg-ground`, `text-main`) are the same colours as variables
 * `--color-<role>` in global.css, so both ways of styling agree.
 */
import { useMemo } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';
import type { LookSpec } from '../../runtime/contract';
import { lettersOf, type LetterStyle } from './letters';
import { useLookSettings, type EffectsLevel } from './settings';
import { coloursOf, tonesOf, type Tones } from './tones';
import { values as generated } from './values';

export const values: LookSpec = generated;

export interface Theme {
  dark: boolean;
  /** by the look's own role names */
  colour: Record<string, string>;
  /** the same colours by the names the ready parts use */
  tone: Tones;
  fonts: LookSpec['fonts'];
  /** text style of a font role: display, title, body … */
  letters(role: string): LetterStyle;
  /** the look's spacing times `steps`; `space(0.5)` is half of it */
  space(steps?: number): number;
  corner: number;
  motion: LookSpec['motion'];
  /** what the switch adds to the text size; the phone's own text size comes on top of it by itself */
  textScale: number;
  /** text is so large that things side by side should go below each other */
  largeText: boolean;
  reducedMotion: boolean;
  effects: EffectsLevel;
}

export function useTheme(): Theme {
  const settings = useLookSettings();
  const scheme = useColorScheme();
  const { fontScale } = useWindowDimensions();
  const dark = settings.dark ?? scheme === 'dark';
  const reducedMotion = settings.reducedMotion ?? settings.phoneReducesMotion;
  const { textScale } = settings;
  const { effects } = settings; // a gradient or a blur does not move: less motion keeps them
  return useMemo(() => {
    const colour = coloursOf(values, dark ? 'dark' : 'light');
    return {
      dark, colour, tone: tonesOf(colour),
      fonts: values.fonts,
      letters: (role) => lettersOf(values.fonts, role, textScale),
      space: (steps = 1) => Math.round(values.spacing * steps * 100) / 100,
      corner: values.corner, motion: values.motion,
      textScale, largeText: textScale * (fontScale || 1) >= 1.3, reducedMotion, effects,
    };
  }, [dark, textScale, fontScale, reducedMotion, effects]);
}

export { cx, type ClassPart } from './cx';
export { getLookSettings, motionIsReduced, setLookSettings, useLookSettings, type EffectsLevel, type LookSettings } from './settings';
export { fontRole, type LetterStyle } from './letters';
export { type Tones } from './tones';
