/**
 * How the question and the conversation share the left column. The rule: nothing is ever cut in half. The
 * question keeps its button in the same place above the text box; over it stand the newest things that
 * were said, whole, and everything older is one line. No React here; tests/unit/questions-fit.test.ts.
 */

/**
 * How closely the answers are set. Only `dense` takes words away: an explanation is then on the line of
 * its answer and ends in "…".
 */
export const DENSITIES = ["roomy", "snug", "tight", "dense"] as const;
export type Density = (typeof DENSITIES)[number];

/** What the conversation asks of the column, in pixels. */
export interface TalkNeeds {
  /** One line; it is always there. */
  least: number;
  /** The newest thing we said, whole. The answers move closer together for it, but never lose words. */
  nice: number;
  /** A reply the person is waiting for: it has its room even if the answers have to scroll. */
  must: number;
}

/**
 * The most generous way to set the answers that leaves the conversation what it needs, from `from` on.
 * `heightOf` is asked only as often as needed: each answer costs the browser a layout.
 */
export function chooseDensity(
  room: number,
  { least, nice, must }: TalkNeeds,
  heightOf: (density: Density) => number,
  from: Density = "roomy",
  /** The closest it may get; after that the answers scroll. */
  to: Density = "dense",
): { density: Density; most: number } {
  const floor = Math.max(least, must);
  const known = new Map<Density, number>();
  const height = (d: Density) => {
    const h = known.get(d) ?? heightOf(d);
    known.set(d, h);
    return h;
  };
  const wish = Math.max(floor, nice);
  const open = DENSITIES.slice(DENSITIES.indexOf(from), DENSITIES.indexOf(to) + 1);
  const density =
    open.find((d) => d !== "dense" && height(d) + wish <= room) ??
    open.find((d) => height(d) + floor <= room) ??
    to;
  return { density, most: Math.max(0, room - floor) };
}

/**
 * The first of the things said that can stand there whole, counted back from the newest. Everything
 * before it goes into one line. `heights.length` means that not even the newest fits.
 */
export function firstWhole(
  heights: readonly number[],
  room: number,
  { gap, line }: { gap: number; line: number },
): number {
  const total = heights.reduce((sum, h) => sum + h, 0) + gap * Math.max(0, heights.length - 1);
  if (total <= room) return 0;
  let used = line;
  let first = heights.length;
  for (let i = heights.length - 1; i > 0; i--) {
    used += gap + (heights[i] ?? 0);
    if (used > room) break;
    first = i;
  }
  return first;
}
