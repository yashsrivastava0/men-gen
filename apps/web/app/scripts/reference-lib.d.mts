// Types for scripts/reference-lib.mjs (used by the unit tests).
export type Light = "dawn" | "day" | "golden" | "night";
export interface Picture {
  path: string;
  width: number;
  height: number;
}
export function phaseFromName(name: string): Light;
export function isBackgroundCandidate(img: Picture): boolean;
export function pickBackgrounds<T extends Picture>(images: T[]): Partial<Record<Light, T>>;
export function horizonFromRows(rows: { r: number; g: number; b: number }[]): number;
export function dataUrisIn(text: string): { mime: string; base64: string }[];
