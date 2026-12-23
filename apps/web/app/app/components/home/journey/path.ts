/*
 * Where the one phone of the homepage is, and what has happened, at every scroll position. Only sums, so
 * scrolling back undoes everything exactly and a test can walk through it (tests/unit/home-journey.test.ts).
 */

/** A place in the window: the phone's top left corner, and its width as a share of its drawn width. */
export interface Place {
  x: number;
  y: number;
  s: number;
}

/** The phone is here when the page is scrolled this far. */
export interface Key extends Place {
  at: number;
  /** On the way here it goes this way first, so that it is out of the way of words. */
  first?: "x" | "y";
}

/** From where to where a scene stays in the window while the page scrolls on. */
export interface Span {
  from: number;
  to: number;
}

export const SCENES = ["ask", "brief", "map", "code"] as const;
export type Scene = (typeof SCENES)[number];
export type Spans = Record<Scene, Span>;

/** What has happened so far. Every field only grows while scrolling down. */
export interface Beats {
  /** How many of the recorded answers are picked. */
  picked: 0 | 1 | 2;
  /** The line of the Brief is corrected. */
  corrected: boolean;
  /** How much of the map is drawn, 0 to 1 in twentieths. */
  drawn: number;
  /** The phone has become a screen on the map. */
  landed: boolean;
  /** Every screen is drawn: now it can be approved. */
  complete: boolean;
  approved: boolean;
  /** The phone has come out of the map again. */
  left: boolean;
  /** How much of the file is written, 0 to 1 in hundredths. */
  written: number;
  /** The sketch has turned into the screen. */
  real: boolean;
}

/** Everything done: what the page says without scrolling effects, and in its HTML. */
export const DONE: Beats = {
  picked: 2,
  corrected: true,
  drawn: 1,
  landed: true,
  complete: true,
  approved: true,
  left: true,
  written: 1,
  real: true,
};

/**
 * The part of a scene in which the phone goes into the map. It is the first screen there: the others are
 * drawn around it, and the names come when it has landed, so it never flies over a word.
 */
export const DIVE = { from: 0.06, to: 0.36 } as const;
/** From where to where the other screens are drawn. */
const DRAW = { from: DIVE.to, to: 0.78 } as const;

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** How far `y` is on its way through a span. */
export const through = (y: number, { from, to }: Span): number =>
  to > from ? clamp((y - from) / (to - from)) : y >= to ? 1 : 0;

/** Where a part of a scene begins and ends on the page. */
export const partOf = ({ from, to }: Span, part: { from: number; to: number }): Span => ({
  from: from + (to - from) * part.from,
  to: from + (to - from) * part.to,
});

const inSteps = (n: number, steps: number) => Math.round(clamp(n) * steps) / steps;

export function beatsAt(y: number, spans: Spans): Beats {
  const ask = through(y, spans.ask);
  const map = through(y, spans.map);
  const code = through(y, spans.code);
  return {
    picked: ask < 0.3 ? 0 : ask < 0.55 ? 1 : 2,
    corrected: through(y, spans.brief) >= 0.45,
    drawn: inSteps((map - DRAW.from) / (DRAW.to - DRAW.from), 20),
    landed: map >= DIVE.to,
    complete: map >= DRAW.to,
    approved: map >= 0.9,
    left: y > spans.map.to + 2,
    written: inSteps((code - 0.02) / 0.62, 100),
    real: code >= 0.68,
  };
}

const gentle = (k: number) => k * k * (3 - 2 * k);

/** The phone's place. `keys` are in the order of the page. */
export function placeAt(y: number, keys: readonly Key[]): Place {
  const next = keys.findIndex((k) => k.at > y);
  const b = keys[next === -1 ? keys.length - 1 : next];
  const a = keys[next - 1] ?? b;
  if (!a || !b) return { x: 0, y: 0, s: 1 };
  const k = gentle(through(y, { from: a.at, to: b.at }));
  const soon = 1 - (1 - k) ** 2;
  const [kx, ky] = [b.first === "x" ? soon : k, b.first === "y" ? soon : k];
  return { x: a.x + (b.x - a.x) * kx, y: a.y + (b.y - a.y) * ky, s: a.s + (b.s - a.s) * k };
}

/** How clear the phone is. On the map it hands over to the drawing of its own screen, and comes out of it. */
export function clearAt(y: number, map: Span): number {
  const lands = partOf(map, { from: DIVE.to - 0.05, to: DIVE.to });
  // it comes out within the first fortieth of the way to the next scene
  const leaves = { from: map.to, to: map.to + Math.max(12, (map.to - map.from) * 0.05) };
  return y <= map.to ? 1 - through(y, lands) : through(y, leaves);
}
