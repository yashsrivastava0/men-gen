import { hexToLinear, type RGB } from "./palette";

/**
 * Flower colours (the light of the day shades them in the shaders). Order matches FLOWER_KINDS:
 * daisy, buttercup, coral cosmos, pink cosmos, cornflower.
 */
export const FLOWER_PETALS: readonly RGB[] = ["#fbfaf4", "#ffd21c", "#ff7c5e", "#f6a0c0", "#3d70e8"].map(
  hexToLinear,
);
export const FLOWER_CENTRES: readonly RGB[] = ["#f2b01a", "#d9a800", "#f5c21d", "#f2bd20", "#22408e"].map(
  hexToLinear,
);
/** Far-off flowers seen as specks on the ground: white, yellow, coral, blue. */
export const FLOWER_SPECKS: readonly RGB[] = ["#f4f3ea", "#ffd02a", "#ff8a6a", "#5a82e6"].map(hexToLinear);
/** Petals lifted by the gusts: white, pink, coral. */
export const PETAL_COLOURS: readonly RGB[] = ["#fff8f2", "#f7a6c2", "#ff9877"].map(hexToLinear);
/** Fireflies glow warm yellow-green (above 1: they are light sources). */
export const FIREFLY_GLOW: RGB = [2.1, 1.75, 0.62];
