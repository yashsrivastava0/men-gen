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

/**
 * The framing for a page kind when the visitor asked for reduced motion: the camera never moves
 * (it stays where the hero and the still posters put it); only the page's look changes, as a cut
 * (calmer wind and softer light behind panels).
 */
export function stillFraming(mode: SceneMode): Framing {
  const hero = FRAMINGS.hero;
  return { ...FRAMINGS[mode], horizon: hero.horizon, height: hero.height, yaw: hero.yaw, x: hero.x };
}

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

export interface JourneyOffsets {
  /** Metres walked into the meadow. */
  forward: number;
  /** Metres the camera sinks (negative rises). */
  down: number;
  /** Shift of the horizon as a fraction of the screen height (+ lower on screen, more sky). */
  horizon: number;
}

/**
 * The homepage scroll journey, as keys (scroll progress, then the camera at that point), tuned
 * against the sections behind them: the hero (0), "How it works" (0.14 to 0.69: its heading on
 * the sky, then the steps with the meadow coming closer), the examples (0.7 to 0.9: heading on
 * the sky, phones over the meadow), the companies card (0.91) and the last call to action with
 * the footer (1). Near the end the camera rises and looks up, so "What will you build?" sits on
 * open sky, never on a wall of grass or across the horizon line.
 */
export const JOURNEY_KEYS: readonly (readonly [
  progress: number,
  forward: number,
  down: number,
  horizon: number,
])[] = [
  [0, 0, 0, 0],
  [0.15, 0.5, 0.04, -0.02],
  [0.45, 1.9, 0.18, -0.06],
  [0.7, 2.8, 0.22, -0.07],
  [0.86, 3.2, 0.14, 0],
  [1, 3.4, 0, 0.14],
];

/** Monotone cubic interpolation (Fritsch-Carlson) of one channel of JOURNEY_KEYS. */
function monotone(channel: 1 | 2 | 3, p: number): number {
  const keys = JOURNEY_KEYS;
  const n = keys.length;
  const x = (i: number) => keys[i]?.[0] ?? 0;
  const y = (i: number) => keys[i]?.[channel] ?? 0;
  const t = Math.min(x(n - 1), Math.max(x(0), Number.isFinite(p) ? p : 0));
  let i = 0;
  while (i < n - 2 && t > x(i + 1)) i++;
  const slope = (k: number) => (y(k + 1) - y(k)) / (x(k + 1) - x(k));
  // flat at both ends; inside, the weighted harmonic mean of the two slopes (0 at a turn), which
  // never overshoots a key
  const tangent = (k: number) => {
    if (k === 0 || k === n - 1) return 0;
    const a = slope(k - 1);
    const b = slope(k);
    if (a * b <= 0) return 0;
    const h0 = x(k) - x(k - 1);
    const h1 = x(k + 1) - x(k);
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  };
  const h = x(i + 1) - x(i);
  const u = (t - x(i)) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * y(i) +
    (u3 - 2 * u2 + u) * h * tangent(i) +
    (-2 * u3 + 3 * u2) * y(i + 1) +
    (u3 - u2) * h * tangent(i + 1)
  );
}

/** Camera offsets for journey progress 0..1 (see JOURNEY_KEYS). */
export function journeyOffsets(progress: number): JourneyOffsets {
  return { forward: monotone(1, progress), down: monotone(2, progress), horizon: monotone(3, progress) };
}

/** Exponential approach: move `current` toward `target` with time constant `tau` seconds. */
export function approach(current: number, target: number, dt: number, tau: number): number {
  if (tau <= 0) return target;
  return target + (current - target) * Math.exp(-dt / tau);
}
