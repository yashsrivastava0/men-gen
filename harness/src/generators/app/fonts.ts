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

/** Which shipped family takes the place of a family nobody has a file of (harness/fonts/catalogue.json, `stand_ins`). */
export interface StandIns { rules: { like: string[]; body: string; display: string }[]; else: { body: string; display: string } }
/** A font of the drawn model that is not the one the look names. It is never stored: the model on disk keeps its name. */
export type DrawnFont = Font & { instead_of?: string };
const BIG_ROLES = /display|title|heading|number|headline|hero/i;

export function standInFor(font: Font, standIns: StandIns): string {
  const name = font.family.trim().toLowerCase();
  const rule = standIns.rules.find((one) => one.like.some((word) => name.includes(word))) ?? standIns.else;
  return BIG_ROLES.test(font.role) || font.points >= 22 ? rule.display : rule.body;
}

/** The families the app can draw with besides the library's: the phone's own letters and the owner's font files. */
export function ownFamilies(assets: AppModel['assets']): string[] {
  return Object.values(assets).filter((asset) => asset.kind === 'font').map((asset) => WEIGHTED.exec(asset.title)?.[1] ?? asset.title);
}

export const isPhoneLetters = (family: string): boolean => OWN_LETTERS.test(family.trim());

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
 * app is generated, so a family the art director or a wish chooses later gets its file too. A family with no file anywhere
 * (a book may name "Georgia") gets a shipped stand-in, which the generated files say. The model on disk is not changed.
 */
export function withLibraryFonts(model: AppModel, library: LibraryFamily[], standIns?: StandIns): AppModel {
  const owned = new Set(ownFamilies(model.assets).map((family) => family.trim().toLowerCase()));
  const shipped = (family: string) => library.find((one) => one.family.toLowerCase() === family.trim().toLowerCase());
  const added: Record<string, AssetRecord> = {};
  let stood = false;
  const fonts = model.look.fonts.map((font): DrawnFont => {
    const wanted = font.family.trim().toLowerCase();
    if (owned.has(wanted) || isPhoneLetters(wanted)) return font;
    let drawn: DrawnFont = font;
    let family = shipped(wanted);
    if (!family && standIns) {
      family = shipped(standInFor(font, standIns));
      if (family) { drawn = { ...font, family: family.family, instead_of: font.family.trim() }; stood = true; }
    }
    const file = family && !owned.has(family.family.toLowerCase()) ? nearest(family.files, font.weight) : undefined;
    if (family && file) {
      added[`ast_font_${family.family.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${file.weight}`] = {
        file: join(family.dir, file.file), kind: 'font', title: `${family.family} w${file.weight}`,
        source: family.from, licence: family.licence, may_ship: 'yes', sha256: file.sha256,
      };
    }
    return drawn;
  });
  if (!Object.keys(added).length && !stood) return model;
  return { ...model, assets: { ...added, ...model.assets }, look: stood ? { ...model.look, fonts } : model.look };
}

/** "<asked> -> <drawn>" for each family a stand-in took the place of. */
export function stoodIn(model: AppModel): Record<string, string> {
  const out = (model.look.fonts as DrawnFont[]).filter((font) => font.instead_of).map((font) => [font.instead_of!, font.family] as const);
  return Object.fromEntries([...new Map(out)].sort(([a], [b]) => compare(a, b)));
}

export interface FontProblem { code: 'font_missing'; family: string; roles: string[]; message: string }

/** A warning for the report. It never stops a build: the app works, only its letters are not the chosen ones. */
export function fontProblems(model: AppModel): FontProblem[] {
  return Object.entries(missingFonts(model)).map(([family, roles]) => ({
    code: 'font_missing', family, roles,
    message: `The font "${family}" (${roles.join(', ')}) has no file in the app, so ${FONT_LINE}. Add it to the assets as a font with the title "${family}".`,
  }));
}
