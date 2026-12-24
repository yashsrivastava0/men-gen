/**
 * The approval page of Compass's complete package (`GET .../package`, views/package_models.py), in the
 * website's own names, and the one-touch changes a person can make on it (domain/events.py, PackageAction).
 */
import type { Drawn, Palette, ScreenSketch } from "./types";

/** Where a line comes from, as Compass marks it. */
export type Mark = "said" | "usual" | "guess" | "open";

export interface PageCheck {
  id: string;
  question: string;
  options: { text: string; changes: string }[];
  /** What is built until somebody decides. */
  safe: string;
  /** Filled once it was decided. */
  answer: string;
}

export interface PageFeature {
  id: string;
  name: string;
  sentence: string;
  mark: Mark;
}

export interface PageGroup {
  id: string;
  title: string;
  features: PageFeature[];
}

export interface PageLeftOut {
  id: string;
  what: string;
  kind: "refused" | "later" | "offered" | "not_possible";
  /** The person's own words. */
  quote: string;
  instead: string;
}

export interface PageAssumed {
  target: string;
  line: string;
  text: string;
  /** The feature or screen it belongs to. */
  about: string;
  /** A number stands in it: those come first. */
  figure: boolean;
  reason: string;
}

export interface PageLook {
  style: string;
  colours: string;
  coloursAreARule: boolean;
  mainScreen: string;
  likedApp: string;
  palette: Palette | null;
  drawing: Drawn;
  sketch: ScreenSketch | null;
}

export type SizeBand = "small" | "medium" | "large";

export interface PackagePage {
  version: number;
  hash: string;
  language: string;
  title: string;
  /** The app in two lines. */
  lines: string[];
  pleaseCheck: PageCheck[];
  groups: PageGroup[];
  leftOut: PageLeftOut[];
  assumed: PageAssumed[];
  look: PageLook | null;
  size: { band: SizeBand; features: number; screens: number; setByUser: boolean };
  approvable: boolean;
  blockers: string[];
}

export type PackageAction =
  /** `was` is what the line said on screen: the engine does not write over a line that has changed since. */
  | { action: "change"; target: string; line: string; was: string; text: string }
  | { action: "answer"; target: string; option?: number; text?: string }
  | { action: "leave_out"; target: string; decision: "later" | "no" }
  | { action: "bring_in"; target: string }
  | { action: "set_size"; band: SizeBand };
