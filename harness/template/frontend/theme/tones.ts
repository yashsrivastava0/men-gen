/**
 * The colours the ready parts need, found among the look's own role names. Every look names its roles itself
 * (`text` or `letters`, `text_on_main` or `on_main`), so each tone has a short list of names and a colour of the
 * same look to fall back on. No colour is made up here but one: the coloured top of a page in the dark, which is the
 * strong colour laid thinly over the ground, because a strong colour is light in the dark and would glare from edge to edge.
 */
import type { LookSpec } from '../../runtime/contract';

export interface Tones {
  ground: string; onGround: string;
  card: string; onCard: string;
  quiet: string;
  main: string; onMain: string;
  second: string; onSecond: string;
  /** a large surface in the app's own colour, for the top of a page or one box: the strong colour by day, a deep form of it in the dark */
  band: string; onBand: string;
  line: string;
  success: string; onSuccess: string;
  warning: string; onWarning: string;
  error: string; onError: string;
  /** words and lines that say what is wrong, straight on the ground or on a card; `onError` is for letters on the error colour */
  wrong: string;
  disabled: string; onDisabled: string;
  /** the ring around what the keyboard is on */
  focus: string;
}

export function coloursOf(look: LookSpec, side: 'light' | 'dark'): Record<string, string> {
  const colours: Record<string, string> = {};
  for (const [role, pair] of Object.entries(look.colours)) colours[role] = pair[side];
  return colours;
}

/** Does a dark colour lie here, so that light letters read better on it? */
export const isDark = (colour: string): boolean => contrast(colour, '#FFFFFF') > contrast(colour, '#000000');

/** `share` of one colour over another; what is no plain #rrggbb stays the one below. */
export function laidOver(below: string, above: string, share: number): string {
  const parts = (colour: string) => /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour)?.slice(1).map((part) => parseInt(part, 16));
  const [a, b] = [parts(below), parts(above)];
  if (!a || !b) return below;
  return `#${a.map((v, i) => Math.round(v + (b[i]! - v) * share).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** How far two colours stand apart for the eye, 1 to 21 (WCAG). What is no plain #rrggbb counts as apart. */
function contrast(a: string, b: string): number {
  const light = (colour: string): number | null => {
    const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
    if (!hex) return null;
    const [r, g, blue] = hex.slice(1).map((part) => parseInt(part, 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  };
  const [one, two] = [light(a), light(b)];
  return one === null || two === null ? 21 : (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

export function tonesOf(colours: Record<string, string>): Tones {
  const find = (names: string[], otherwise: string): string => {
    for (const name of names) {
      const value = colours[name];
      if (value) return value;
    }
    return otherwise;
  };
  const on = (role: string, otherwise: string) => find([`text_on_${role}`, `on_${role}`, `letters_on_${role}`, `${role}_letters`, `${role}_text`], otherwise);

  const every = Object.values(colours);
  const ground = find(['ground', 'background', 'paper', 'base'], every[0] ?? 'transparent');
  const onGround = find(['text', 'letters', 'ink', 'on_ground', 'text_on_ground'], every.find((colour) => colour !== ground) ?? ground);
  const quiet = find(['quiet_text', 'quiet', 'quiet_letters', 'muted', 'text_quiet'], onGround);
  const card = find(['card', 'surface', 'raised', 'sheet'], ground);
  const main = find(['main', 'primary', 'accent'], onGround);
  const second = find(['second', 'secondary', 'accent_2'], main);
  const line = find(['line', 'border', 'edge', 'outline'], quiet);
  const disabled = find(['disabled', 'off', 'grey'], line);
  const error = find(['error', 'danger', 'wrong'], card);
  const onError = on('error', onGround);
  // one look has a red surface with white letters, another a pale one with red letters: the one of the two that can be read here
  const wrong = [error, onError].find((colour) => Math.min(contrast(colour, ground), contrast(colour, card)) >= 4.5) ?? onGround;
  const onMain = on('main', ground);
  // at most as strong as the letters of the ground can still be read on
  const deep = [0.3, 0.2, 0.1].map((share) => laidOver(ground, main, share)).find((colour) => contrast(colour, onGround) >= 4.5) ?? ground;
  const [band, onBand] = isDark(ground) ? [deep, onGround] : [main, onMain];
  return {
    ground, onGround, card, onCard: on('card', onGround), quiet,
    main, onMain, second, onSecond: on('second', ground), band, onBand, line,
    success: find(['success', 'good'], card), onSuccess: on('success', onGround),
    warning: find(['warning', 'caution'], card), onWarning: on('warning', onGround),
    error, onError, wrong,
    disabled, onDisabled: on('disabled', quiet), focus: find(['focus', 'focus_ring'], onGround),
  };
}
