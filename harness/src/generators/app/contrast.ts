/** Which colours of a look cannot be read on each other (design 7.13: 4.5 to 1). Pure; used by checks and the art director. */
import type { LookRecord } from '../../contracts/index.ts';
import { sortedKeys } from '../shared/text.ts';

export interface LookProblem {
  code: 'contrast' | 'not_a_colour' | 'missing_role';
  front: string; // role of the letters
  back: string; // role of the ground, or ''
  mode: 'light' | 'dark' | '';
  ratio: number | null;
  needed: number | null;
  message: string;
}

export const COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const TEXT = 4.5;
const LETTERS = ['text', 'letters', 'ink', 'quiet_text', 'quiet', 'quiet_letters', 'muted', 'text_quiet'];
const GROUNDS = ['ground', 'background', 'paper', 'base', 'card', 'surface', 'raised', 'sheet'];

export function lookProblems(look: Pick<LookRecord, 'colours'>): LookProblem[] {
  const problems: LookProblem[] = [];
  const { colours } = look;
  const has = (role: string) => Object.hasOwn(colours, role);
  for (const role of sortedKeys(colours)) {
    for (const mode of ['light', 'dark'] as const) {
      const value = colours[role]![mode];
      if (!COLOUR.test(value)) problems.push({ code: 'not_a_colour', front: role, back: '', mode, ratio: null, needed: null, message: `The ${mode} colour of "${role}" is not written as #RRGGBB.` });
    }
  }
  for (const [name, others] of [['ground', GROUNDS.slice(0, 4)], ['text', LETTERS.slice(0, 3)], ['main', ['main', 'primary', 'accent']]] as const) {
    if (!others.some(has)) problems.push({ code: 'missing_role', front: name, back: '', mode: '', ratio: null, needed: null, message: `The look has no colour for "${name}". Every screen needs one.` });
  }
  for (const [front, back] of colourPairs(sortedKeys(colours))) {
    for (const mode of ['light', 'dark'] as const) {
      const ratio = contrast(colours[front]![mode], colours[back]![mode]);
      if (ratio === null || ratio >= TEXT) continue;
      const shown = Math.floor(ratio * 100) / 100;
      problems.push({ code: 'contrast', front, back, mode, ratio: shown, needed: TEXT, message: `"${front}" on "${back}" has a contrast of ${shown} in ${mode}; ${TEXT} is needed. Make one of them lighter or darker.` });
    }
  }
  return problems;
}

/** [letters, ground]: the plain letters on every ground, and each `text_on_x` or `on_x` on its own `x`. */
function colourPairs(roles: string[]): [string, string][] {
  const has = new Set(roles);
  const pairs = LETTERS.filter((role) => has.has(role)).flatMap((front) => GROUNDS.filter((role) => has.has(role)).map((back): [string, string] => [front, back]));
  for (const front of roles) {
    const back = /^(?:text_on_|letters_on_|on_)(.+)$/.exec(front)?.[1] ?? /^(.+)_(?:text|letters)$/.exec(front)?.[1];
    if (back && has.has(back)) pairs.push([front, back]);
  }
  return pairs;
}

export function rgb(colour: string): [number, number, number] | null {
  if (!COLOUR.test(colour)) return null;
  const hex = colour.length === 4 ? [...colour.slice(1)].map((c) => c + c).join('') : colour.slice(1, 7);
  return [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
}

/** The ratio of WCAG 2, 1 to 21; null when one of them is not a colour. */
export function contrast(a: string, b: string): number | null {
  const light = [a, b].map((colour) => {
    const parts = rgb(colour);
    if (!parts) return null;
    const [r, g, bl] = parts.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  });
  const [one, two] = light;
  if (one === null || one === undefined || two === null || two === undefined) return null;
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}
