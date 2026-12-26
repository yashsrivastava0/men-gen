/**
 * The colours the ready parts need, found among the look's own role names. Every look names its roles itself
 * (`text` or `letters`, `text_on_main` or `on_main`), so each tone has a short list of names and a colour of the
 * same look to fall back on. No colour is ever made up here.
 */
import type { LookSpec } from '../../runtime/contract';

export interface Tones {
  ground: string; onGround: string;
  card: string; onCard: string;
  quiet: string;
  main: string; onMain: string;
  second: string; onSecond: string;
  line: string;
  success: string; onSuccess: string;
  warning: string; onWarning: string;
  error: string; onError: string;
  disabled: string; onDisabled: string;
  /** the ring around what the keyboard is on */
  focus: string;
}

export function coloursOf(look: LookSpec, side: 'light' | 'dark'): Record<string, string> {
  const colours: Record<string, string> = {};
  for (const [role, pair] of Object.entries(look.colours)) colours[role] = pair[side];
  return colours;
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
  return {
    ground, onGround, card, onCard: on('card', onGround), quiet,
    main, onMain: on('main', ground), second, onSecond: on('second', ground), line,
    success: find(['success', 'good'], card), onSuccess: on('success', onGround),
    warning: find(['warning', 'caution'], card), onWarning: on('warning', onGround),
    error: find(['error', 'danger', 'wrong'], card), onError: on('error', onGround),
    disabled, onDisabled: on('disabled', quiet), focus: find(['focus', 'focus_ring'], onGround),
  };
}
