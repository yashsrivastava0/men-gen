/** Compass's drawing data (domain/cards.py: LookDrawing, ScreenSketch; domain/package.py: Palette) in our names. */
import type { Drawn, Palette, ScreenSketch } from "../types";
import { plain } from "./compass-words";
import { type Json, number, object, text, texts } from "./json";

const HEX = /^#[0-9a-f]{6}$/i;

/** Null when a role is missing or is not a colour: nothing from outside is painted unchecked. */
export function paletteOf(x: unknown): Palette | null {
  const p = object(x);
  const roles = {
    ground: text(p.ground),
    card: text(p.card),
    text: text(p.text),
    quietText: text(p.quiet_text),
    main: text(p.main),
    textOnMain: text(p.text_on_main),
    second: text(p.second),
    textOnSecond: text(p.text_on_second),
  };
  if (!Object.values(roles).every((c) => HEX.test(c))) return null;
  return { name: plain(p.name), ...roles };
}

export function drawnOf(x: unknown): Drawn {
  const o = object(x);
  const colours = paletteOf(o.colours);
  const round = number(o.round);
  const density = text(o.density);
  return {
    ...(colours ? { colours } : {}),
    ...(round === 0 || round === 1 || round === 2 ? { round } : {}),
    ...(density === "calm" || density === "balanced" || density === "full" ? { density } : {}),
    ...(typeof o.dark === "boolean" ? { dark: o.dark } : {}),
    ...(text(o.layout) ? { layout: text(o.layout) } : {}),
  };
}

export function sketchOf(x: unknown): ScreenSketch | null {
  const s: Json = object(x);
  if (!text(s.title)) return null;
  return {
    title: plain(s.title),
    items: texts(s.items).map(plain),
    details: texts(s.details).map(plain),
    action: plain(s.action),
    places: texts(s.places).map(plain),
    layout: text(s.layout),
  };
}
