import { PHASES, type Phase } from "~/lib/phase";

/**
 * The still posters (public/scene/poster-<phase><suffix>.jpg), captured from the live scene with
 * `node scripts/scene-tools.mjs posters`. Three shapes per light, so the crossfade from poster to
 * live meadow never jumps in framing at any window shape (background-size: cover, position 50 %
 * 60 %, lines each one up with the live camera):
 *
 * - standard (1600 x 900): laptops and desktops. The live camera keeps a 40 degree vertical view
 *   on every screen at least 0.84 as wide as tall, so a height-fitted poster matches it.
 * - wide (2160 x 900): screens 1.9 : 1 and wider (the same view, more of it at the sides; a
 *   separate file because the meadow is laid out across the width the camera sees).
 * - tall (720 x 1415): tablets and phones, where the live camera keeps a 34 degree horizontal
 *   view instead (width-fitted on tablets, height-fitted on narrow phones).
 *
 * public/phase.js preloads the same file before the first paint, and scripts/scene-tools.mjs
 * captures the same sizes; keep them in step (tests/unit/scene-poster.test.ts checks).
 */
export interface PosterShape {
  suffix: "" | "-wide" | "-tall";
  /** Capture size, CSS pixels. */
  size: readonly [number, number];
  /** Media query that selects this shape (null: the default). */
  query: string | null;
}

export const POSTER_SHAPES: readonly PosterShape[] = [
  { suffix: "", size: [1600, 900], query: null },
  { suffix: "-wide", size: [2160, 900], query: "(min-aspect-ratio: 19/10)" },
  { suffix: "-tall", size: [720, 1415], query: "(max-aspect-ratio: 21/25)" },
];

/** The scene clock (seconds) in the posters and in the reduced-motion still: the same moment. */
export const STILL_TIME = 6;

export function posterUrl(phase: Phase, suffix: PosterShape["suffix"] = ""): string {
  return `/scene/poster-${phase}${suffix}.jpg`;
}

/**
 * CSS that picks the poster for the light (<html data-phase>) and the window shape. Only the rule
 * that applies downloads its picture.
 */
export function posterCss(selector: string): string {
  return POSTER_SHAPES.map((shape) => {
    const rules = PHASES.map(
      (p) => `:root[data-phase=${p}] ${selector}{background-image:url(${posterUrl(p, shape.suffix)})}`,
    ).join("");
    return shape.query ? `@media ${shape.query}{${rules}}` : rules;
  }).join("");
}
