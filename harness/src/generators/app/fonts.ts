/**
 * Which fonts of the look the app really has. A font is only there when the book's assets hold its file: the shell loads
 * each font asset under its title. For every other one the phone's own letters are shown, and that is said, never silent.
 */
import type { AppModel, LookRecord } from '../../contracts/index.ts';
import { compare } from '../shared/text.ts';

/** React Native's and react-native-web's name for the phone's own letters. */
export const PHONE_LETTERS = 'System';
export const FONT_LINE = "the phone's own letters are shown";

type Font = LookRecord['fonts'][number];

function titles(model: AppModel): Map<string, string> {
  return new Map(Object.values(model.assets).filter((asset) => asset.kind === 'font').map((asset) => [asset.title.trim().toLowerCase(), asset.title]));
}

/** The name to draw with: the asset's own title, or the phone's letters. */
export function drawnFamily(model: AppModel, font: Font): string {
  const wanted = font.family.trim();
  return titles(model).get(wanted.toLowerCase()) ?? PHONE_LETTERS;
}

/** family -> the roles that wanted it, for fonts with no file in the app. */
export function missingFonts(model: AppModel): Record<string, string[]> {
  const have = titles(model);
  const missing = new Map<string, Set<string>>();
  for (const font of model.look.fonts) {
    const family = font.family.trim();
    if (family === PHONE_LETTERS || have.has(family.toLowerCase())) continue;
    missing.set(family, (missing.get(family) ?? new Set()).add(font.role));
  }
  return Object.fromEntries([...missing].sort(([a], [b]) => compare(a, b)).map(([family, roles]) => [family, [...roles].sort(compare)]));
}

export interface FontProblem { code: 'font_missing'; family: string; roles: string[]; message: string }

/** A warning for the report. It never stops a build: the app works, only its letters are not the chosen ones. */
export function fontProblems(model: AppModel): FontProblem[] {
  return Object.entries(missingFonts(model)).map(([family, roles]) => ({
    code: 'font_missing', family, roles,
    message: `The font "${family}" (${roles.join(', ')}) has no file in the app, so ${FONT_LINE}. Add it to the assets as a font with the title "${family}".`,
  }));
}
