import {
  type FeatureChoice,
  type LookDrawing,
  MAIN_LAYOUTS,
  type MainLayout,
  type MainSketch,
  type Palette,
  type StyleLook,
} from "../types";
import { plain } from "./compass-words";
import { object, rows, text, texts } from "./json";

/*
 * The parts of a look as Compass sends them (domain/package.py). Nothing is trusted: a colour that is not
 * "#RRGGBB" or a layout we cannot draw is simply not there, and the drawing takes its calm default.
 */

const HEX = /^#[0-9a-fA-F]{6}$/;
export const PALETTE_ROLES = [
  "ground",
  "card",
  "text",
  "quiet_text",
  "main",
  "text_on_main",
  "second",
  "text_on_second",
] as const;
const STATUS_ROLES = ["success", "warning", "error", "notice"] as const;

export function paletteOf(x: unknown): Palette | undefined {
  const o = object(x);
  if (!PALETTE_ROLES.every((role) => HEX.test(text(o[role])))) return undefined;
  const roles = [...PALETTE_ROLES, ...STATUS_ROLES.filter((role) => HEX.test(text(o[role])))];
  const colours = Object.fromEntries(roles.map((role) => [role, text(o[role])]));
  return { ...(colours as unknown as Palette), ...(text(o.name) ? { name: plain(o.name) } : {}) };
}

const one = <T extends string>(x: unknown, allowed: readonly T[]): T | undefined =>
  allowed.find((a) => a === x);

export function styleOf(x: unknown): StyleLook | undefined {
  const o = object(x);
  if (Object.keys(o).length === 0) return undefined;
  return {
    round: o.round === 0 || o.round === 2 ? o.round : 1,
    density: one(o.density, ["calm", "balanced", "full"] as const) ?? "balanced",
    letters: one(o.letters, ["plain", "friendly", "classic", "strong"] as const) ?? "plain",
    dark: o.dark === true,
  };
}

export const layoutOf = (x: unknown): MainLayout | undefined => one(x, MAIN_LAYOUTS);

export function drawingOf(x: unknown): LookDrawing | undefined {
  const o = object(x);
  const style = styleOf(o.style);
  const palette = paletteOf(o.palette);
  const layout = layoutOf(o.layout);
  if (!style && !palette && !layout) return undefined;
  return { ...(style ? { style } : {}), ...(palette ? { palette } : {}), ...(layout ? { layout } : {}) };
}

export function sketchOf(x: unknown): MainSketch | undefined {
  const o = object(x);
  const items = rows(o.items).flatMap((i) =>
    text(i.title)
      ? [
          {
            title: plain(i.title),
            ...(text(i.line) ? { line: plain(i.line) } : {}),
            ...(text(i.badge) ? { badge: plain(i.badge) } : {}),
          },
        ]
      : [],
  );
  if (!text(o.title) && items.length === 0) return undefined;
  return {
    title: plain(o.title),
    layout: layoutOf(o.layout) ?? "list",
    items,
    mainAction: plain(o.main_action),
    places: texts(o.places).map(plain),
  };
}

export const choiceOf = (x: unknown): FeatureChoice | undefined => one(x, ["first", "later", "no"] as const);
