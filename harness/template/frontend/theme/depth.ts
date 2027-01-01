/**
 * Depth and shape of a look: more than one corner size, and three levels of raised things, drawn the way the look chose.
 * Shadows are `boxShadow`, which the phone and the browser both draw. Nothing here names a colour of its own: a shadow
 * takes the look's ink or main colour, and black in the dark, where a lighter edge shows what lies on top.
 */
import type { ViewStyle } from 'react-native';
import type { Elevation } from './kinds';
import type { Tones } from './tones';

export type Level = 0 | 1 | 2 | 3;
export interface Radii { s: number; m: number; l: number; full: number }

/** small for chips and inner things, medium for controls and rows, large for cards and sheets */
export function radiiOf(corner: number): Radii {
  return { s: Math.round(corner * 0.6), m: corner, l: corner === 0 ? 0 : Math.round(corner * 1.5) + 2, full: 999 };
}

/** `#1B2230` at a strength of 0 to 1. A colour written another way is given back unchanged. */
export function alpha(colour: string, strength: number): string {
  const found = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
  if (!found) return colour;
  const [r, g, b] = [1, 2, 3].map((at) => parseInt(found[at]!, 16));
  return `rgba(${r}, ${g}, ${b}, ${Math.round(strength * 1000) / 1000})`;
}

/** x, y, blur and strength of each shadow, per level. */
const SHADOWS: Record<'soft' | 'lifted', [number, number, number][][]> = {
  soft: [[], [[1, 2, 0.05], [3, 12, 0.07]], [[2, 4, 0.04], [10, 28, 0.11]], [[4, 8, 0.05], [22, 48, 0.18]]],
  lifted: [[], [[1, 3, 0.1], [6, 14, 0.11]], [[3, 8, 0.11], [14, 30, 0.17]], [[6, 14, 0.13], [28, 56, 0.27]]],
};

export function elevationOf(style: Elevation, level: Level, tone: Tones, dark: boolean): ViewStyle {
  if (level === 0 || style === 'flat') return {};
  const edge: ViewStyle = { borderWidth: 1, borderColor: dark ? alpha(tone.onGround, 0.09) : tone.line };
  if (style === 'line') {
    return level === 3 ? { ...edge, boxShadow: `0px 16px 40px ${dark ? 'rgba(0, 0, 0, 0.5)' : alpha(tone.onGround, 0.14)}` } : edge;
  }
  if (style === 'hard') {
    const far = level * 2 + 1;
    const ink = dark ? tone.line : tone.onGround;
    return { borderWidth: 1.5, borderColor: ink, boxShadow: `${far}px ${far}px 0px ${ink}` };
  }
  if (style === 'glow') {
    const strength = [0, 0.22, 0.32, 0.42][level]!;
    return { borderWidth: 1, borderColor: alpha(tone.main, 0.28), boxShadow: `0px ${level * 4}px ${level * 14}px ${alpha(tone.main, dark ? strength : strength * 0.8)}` };
  }
  const boxShadow = SHADOWS[style][level]!
    .map(([y, blur, strength]) => `0px ${y}px ${blur}px ${dark ? `rgba(0, 0, 0, ${Math.min(0.8, strength * 3)})` : alpha(tone.onGround, strength)}`)
    .join(', ');
  return dark ? { ...edge, boxShadow } : { boxShadow };
}
