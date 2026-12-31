/** What the controls share: the faint well of a track, a raised piece, a readable ink and the line that says why. */
import type { ViewStyle } from 'react-native';
import { alpha, type Level, type Theme } from '@theme';
import { subId } from '../ids';
import { Txt } from '../layout/Txt';

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** The ground of a track or an empty part: a faint ink of the look, so it reads on ground and card, light and dark. */
export const well = (theme: Theme): string => alpha(theme.tone.onGround, theme.dark ? 0.12 : 0.07);

/** How a piece lies above its track: the look's own depth, a thin line on a slow phone. */
export const raised = (theme: Theme, level: Level = 1): ViewStyle =>
  theme.effects === 'full' ? theme.elevation(level) : { borderWidth: 1, borderColor: theme.tone.line };

const channels = (colour: string): number[] | null => /^#[0-9a-f]{6}$/i.test(colour) ? [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)) : null;
const light = (rgb: number[]): number => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** `ink`, drawn towards `plain` only as far as it must be to be read on a wash of itself over `under`. */
export function readable(ink: string, under: string, wash: number, plain: string): string {
  const [top, below, other] = [channels(ink), channels(under), channels(plain)];
  if (!top || !below || !other) return ink;
  const floor = light(top.map((v, i) => v * wash + below[i]! * (1 - wash)));
  for (const share of [1, 0.8, 0.6, 0.4]) {
    const mixed = top.map((v, i) => Math.round(v * share + other[i]! * (1 - share)));
    const lit = light(mixed);
    if ((Math.max(lit, floor) + 0.05) / (Math.min(lit, floor) + 0.05) >= 4.5) return share === 1 ? ink : `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  return plain;
}

/** Why it cannot be used now, under the control: `<testID>.not_1`. */
export function Reason({ testID, blocked }: { testID: string; blocked?: string | null }) {
  return blocked ? <Txt role="note" tone="quiet" testID={subId(testID, 'not_1')}>{blocked}</Txt> : null;
}
