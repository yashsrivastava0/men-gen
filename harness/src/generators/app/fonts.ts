/**
 * Which fonts of the look the app really has. A font is there when an asset holds its file: the shell loads each font asset
 * under its title. A file is the owner's (title = the family) or one of the harness's library (harness/fonts/catalogue.json,
 * files in pinned packages), one file for each weight (title "<family> w700"). For every other family the phone's own
 * letters are shown, and that is said, never silent.
 */
import { join } from 'node:path';
import type { AppModel, AssetRecord, LookRecord } from '../../contracts/index.ts';
import { compare } from '../shared/text.ts';

/** React Native's and react-native-web's name for the phone's own letters. */
export const PHONE_LETTERS = 'System';
export const FONT_LINE = "the phone's own letters are shown";
const OWN_LETTERS = /^system(-ui)?$/i; // what a book may call them
const WEIGHTED = /^(.*) w([1-9]00)$/i; // a title that carries its weight; CSS reads "w700" as part of the name

type Font = LookRecord['fonts'][number];

/** A family of harness/fonts/catalogue.json whose package is installed: `dir` is the package, `notice` its licence in there. */
export interface LibraryFamily { family: string; licence: string; from: string; notice: string; dir: string; files: { weight: number; file: string; sha256: string }[] }

const titles = (model: AppModel) => Object.values(model.assets).filter((asset) => asset.kind === 'font').map((asset) => asset.title);

/** The closest weight; between two that are as close, the heavier one for bold letters, else the lighter one. */
function nearest<T extends { weight: number }>(list: T[], wanted: number): T | undefined {
  return [...list].sort((a, b) => Math.abs(a.weight - wanted) - Math.abs(b.weight - wanted) || (wanted >= 600 ? b.weight - a.weight : a.weight - b.weight))[0];
}

/** The asset that draws this font, with the weight its file holds (null: the file is for every weight). */
function fileFor(model: AppModel, font: Font): { title: string; weight: number | null } | undefined {
  const wanted = font.family.trim().toLowerCase();
  const whole = titles(model).find((title) => title.trim().toLowerCase() === wanted);
  if (whole !== undefined) return { title: whole, weight: null };
  const weighted = titles(model).flatMap((title) => {
    const [, family, weight] = WEIGHTED.exec(title) ?? [];
    return family?.trim().toLowerCase() === wanted ? [{ title, weight: Number(weight) }] : [];
  });
  return nearest(weighted, font.weight);
}

/** The name to draw with: the asset's own title, or the phone's letters. */
export function drawnFamily(model: AppModel, font: Font): string {
  return fileFor(model, font)?.title ?? PHONE_LETTERS;
}

/** True when a file that is bold in itself draws some role: the browser must then not thicken it a second time. */
export function boldInTheFile(model: AppModel): boolean {
  return model.look.fonts.some((font) => (fileFor(model, font)?.weight ?? 0) >= 600);
}

/** family -> the roles that wanted it, for fonts with no file in the app. */
export function missingFonts(model: AppModel): Record<string, string[]> {
  const missing = new Map<string, Set<string>>();
  for (const font of model.look.fonts) {
    const family = font.family.trim();
    if (OWN_LETTERS.test(family) || fileFor(model, font)) continue;
    missing.set(family, (missing.get(family) ?? new Set()).add(font.role));
  }
  return Object.fromEntries([...missing].sort(([a], [b]) => compare(a, b)).map(([family, roles]) => [family, [...roles].sort(compare)]));
}

/**
 * The model with a library file for each family and weight of the look that the owner gave no file for. It is made while the
 * app is generated, so a family the art director or a wish chooses later gets its file too. The model on disk is not changed.
 */
export function withLibraryFonts(model: AppModel, library: LibraryFamily[]): AppModel {
  const owned = new Set(titles(model).map((title) => (WEIGHTED.exec(title)?.[1] ?? title).trim().toLowerCase()));
  const added: Record<string, AssetRecord> = {};
  for (const font of model.look.fonts) {
    const wanted = font.family.trim().toLowerCase();
    const family = library.find((one) => one.family.toLowerCase() === wanted);
    const file = family && !owned.has(wanted) ? nearest(family.files, font.weight) : undefined;
    if (!family || !file) continue;
    added[`ast_font_${wanted.replace(/[^a-z0-9]+/g, '_')}_${file.weight}`] = {
      file: join(family.dir, file.file), kind: 'font', title: `${family.family} w${file.weight}`,
      source: family.from, licence: family.licence, may_ship: 'yes', sha256: file.sha256,
    };
  }
  return Object.keys(added).length ? { ...model, assets: { ...added, ...model.assets } } : model;
}

export interface FontProblem { code: 'font_missing'; family: string; roles: string[]; message: string }

/** A warning for the report. It never stops a build: the app works, only its letters are not the chosen ones. */
export function fontProblems(model: AppModel): FontProblem[] {
  return Object.entries(missingFonts(model)).map(([family, roles]) => ({
    code: 'font_missing', family, roles,
    message: `The font "${family}" (${roles.join(', ')}) has no file in the app, so ${FONT_LINE}. Add it to the assets as a font with the title "${family}".`,
  }));
}
