import type { SceneMode } from "~/state/ui";

/** How the camera frames the meadow for a kind of page. */
export interface Framing {
  /** Where the horizon sits, as a fraction of the screen height from the top. */
  horizon: number;
  /** Camera height above the ground, metres. */
  height: number;
  /** Turn to the left (positive) or right, degrees. */
  yaw: number;
  /** Sideways shift, metres (positive = right). */
  x: number;
  /** Wind strength (1 = the full breeze and gusts). */
  wind: number;
  /** 0..1: lower contrast, a touch more haze (behind panels). */
  soften: number;
  /** Cloud drift speed factor. */
  drift: number;
}

export const FRAMINGS: Record<SceneMode, Framing> = {
  hero: { horizon: 0.6, height: 1.0, yaw: 0, x: 0, wind: 1, soften: 0, drift: 1 },
  page: { horizon: 0.6, height: 1.0, yaw: -1.5, x: 0, wind: 0.9, soften: 0.08, drift: 1 },
  // The phone glides right while typing: turn a little to the left so the scene follows it.
  composing: { horizon: 0.61, height: 0.96, yaw: 4, x: -0.25, wind: 1, soften: 0, drift: 1 },
  // Panels cover most of the screen: calmer wind, a lower horizon, softer light.
  workspace: { horizon: 0.67, height: 1.05, yaw: 0, x: 0, wind: 0.5, soften: 0.55, drift: 0.5 },
};

const DEG = Math.PI / 180;

/**
 * Vertical field of view (degrees) for a screen shape: 40 on landscape screens, wider on tall
 * ones so a phone still sees a good width of meadow.
 */
export function verticalFov(aspect: number): number {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  if (a >= 1.2) return 40;
  // keep at least ~34 degrees of horizontal view on tall screens
  const minHalfH = 17 * DEG;
  const v = (2 * Math.atan(Math.tan(minHalfH) / a)) / DEG;
  return Math.min(62, Math.max(40, v));
}

/** Upward pitch (radians) that puts the horizon at `fromTop` (0..1) of the screen. */
export function pitchForHorizon(fromTop: number, vfovDeg: number): number {
  return Math.atan((2 * fromTop - 1) * Math.tan((vfovDeg * DEG) / 2));
}

/** Ease for the scroll journey (gentle at both ends). */
export function easeJourney(p: number): number {
  const t = Math.min(1, Math.max(0, p));
  return t * t * (3 - 2 * t);
}

/** Camera offsets for journey progress 0..1: forward, down, and the horizon rising. */
export function journeyOffsets(progress: number): { forward: number; down: number; horizon: number } {
  const e = easeJourney(progress);
  return { forward: 3.2 * e, down: 0.32 * e, horizon: -0.1 * e };
}

/** Exponential approach: move `current` toward `target` with time constant `tau` seconds. */
export function approach(current: number, target: number, dt: number, tau: number): number {
  if (tau <= 0) return target;
  return target + (current - target) * Math.exp(-dt / tau);
}
