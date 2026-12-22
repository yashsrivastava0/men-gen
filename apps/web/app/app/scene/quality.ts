import type { SceneQuality } from "./types";

export type Tier = Exclude<SceneQuality, "auto">;

export interface TierSettings {
  /** Grass blades in the instanced field. */
  blades: number;
  /** Segments along each blade (smoothness of the curve). */
  bladeSegments: number;
  /** Blade width factor: fewer blades are drawn wider so the field stays full. */
  bladeWidth: number;
  /** Flowers on stems. */
  flowers: number;
  /** Big, out-of-focus plants in the bottom corners. */
  foreground: number;
  /** Petals lifted by each gust. */
  petals: number;
  fireflies: number;
  /** Upper limit for the canvas pixel ratio. */
  pixelRatioCap: number;
  /** Noise octaves in the cloud shader. */
  cloudOctaves: number;
}

export const TIERS: Record<Tier, TierSettings> = {
  low: {
    blades: 15_000,
    bladeSegments: 4,
    bladeWidth: 1.75,
    flowers: 2_400,
    foreground: 14,
    petals: 8,
    fireflies: 14,
    pixelRatioCap: 1,
    cloudOctaves: 2,
  },
  medium: {
    blades: 45_000,
    bladeSegments: 4,
    bladeWidth: 1.25,
    flowers: 4_000,
    foreground: 24,
    petals: 12,
    fireflies: 22,
    pixelRatioCap: 1.25,
    cloudOctaves: 3,
  },
  high: {
    blades: 100_000,
    bladeSegments: 5,
    bladeWidth: 1,
    flowers: 8_000,
    foreground: 32,
    petals: 16,
    fireflies: 28,
    pixelRatioCap: 1.5,
    cloudOctaves: 4,
  },
};

const ORDER: readonly Tier[] = ["low", "medium", "high"];

export interface DeviceHints {
  /** A touch screen is the main pointer (phones, most tablets). */
  coarsePointer: boolean;
  /** navigator.hardwareConcurrency (0 when unknown). */
  cores: number;
  /** navigator.deviceMemory in GB, when the browser reports it. */
  memoryGb?: number;
}

/**
 * The tier to start with. A fixed request wins; "auto" starts high on capable desktops and lower
 * on phones and small machines, then `shouldStepDown` corrects it from measured frame times.
 */
export function initialTier(requested: SceneQuality, hints: DeviceHints): Tier {
  if (requested !== "auto") return requested;
  if (hints.coarsePointer) return hints.cores >= 8 ? "medium" : "low";
  if (hints.memoryGb !== undefined && hints.memoryGb <= 4) return "medium";
  if (hints.cores > 0 && hints.cores < 6) return "medium";
  return "high";
}

/** The next tier down, or null at the bottom. */
export function lowerTier(tier: Tier): Tier | null {
  const i = ORDER.indexOf(tier);
  return i > 0 ? (ORDER[i - 1] ?? null) : null;
}

/** Frames measured before deciding (the first few after start-up are skipped by the caller). */
export const AUTO_SAMPLE_FRAMES = 90;
/** Mean frame interval above which the scene steps down a tier (below about 50 fps). */
export const SLOW_FRAME_MS = 20.5;

/**
 * Decide from frame intervals (ms between animation frames) whether the scene is too slow.
 * The slowest tenth is dropped so one hitch (a tab switch, a GC pause) does not cost quality.
 */
export function shouldStepDown(intervalsMs: readonly number[]): boolean {
  if (intervalsMs.length < 30) return false;
  const sorted = [...intervalsMs].sort((a, b) => a - b);
  const keep = sorted.slice(0, Math.max(1, Math.floor(sorted.length * 0.9)));
  const mean = keep.reduce((s, v) => s + v, 0) / keep.length;
  return mean > SLOW_FRAME_MS;
}

/** Canvas pixel ratio for a tier on a screen with the given devicePixelRatio. */
export function pixelRatioFor(tier: Tier, devicePixelRatio: number): number {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(dpr, TIERS[tier].pixelRatioCap);
}
