/**
 * The one wind of the meadow. A steady breeze lives in the shaders; the gusts are scheduled here,
 * deterministically from the scene clock (so ?freeze= gives the same picture every time), and
 * handed to the shaders as two "fronts" that travel left to right across the field.
 *
 * Positions on the field are measured in "field units": u = x / (|z| + U_NEAR), roughly the
 * tangent of the angle from straight ahead, so a gust crosses the screen at an even pace whether
 * it is near or far. Keep gustProfile() and fieldU() in step with the GLSL in glsl/common.ts.
 */

/** Mean time between gusts, seconds. */
export const GUST_PERIOD = 8;
/** Each gust starts up to this many seconds early or late (so intervals run 6 to 10 s). */
export const GUST_JITTER = 1;
/** The first gust starts this long after the scene clock starts. */
export const GUST_FIRST = 2.5;
/** Speed of a gust front, field units per second (it crosses a wide screen in about 4 s). */
export const GUST_SPEED = 0.42;
/** Where a gust front starts and ends (beyond the left and right edges of the widest screen). */
export const GUST_FROM = -1.8;
export const GUST_TO = 2.0;
/** Distance added to |z| in fieldU, metres. */
export const U_NEAR = 2.5;

export interface Gust {
  index: number;
  /** Scene time the front left GUST_FROM. */
  start: number;
  /** Current position of the front, field units. */
  front: number;
  /** 0..~1.2, already faded in and out at the ends of the run. */
  strength: number;
  /** Half-width of the band, field units. */
  width: number;
}

/** Integer hash to 0..1 (stable across platforms). */
export function hash01(n: number): number {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export function gustStart(k: number): number {
  return GUST_FIRST + k * GUST_PERIOD + (hash01(k) * 2 - 1) * GUST_JITTER;
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Gust number k as seen at scene time t. Gusts before the first (k < 0) are calm. */
export function gustAt(k: number, t: number): Gust {
  const start = gustStart(k);
  const front = GUST_FROM + GUST_SPEED * (t - start);
  const base = k < 0 ? 0 : 0.8 + 0.4 * hash01(k * 7 + 3);
  const envelope = smooth(GUST_FROM, GUST_FROM + 0.4, front) * (1 - smooth(GUST_TO - 0.4, GUST_TO, front));
  return {
    index: k,
    start,
    front,
    strength: t < start ? 0 : base * envelope,
    width: 0.2 + 0.1 * hash01(k * 13 + 1),
  };
}

/** The newest gust that has started, and the one before it (at most two overlap). */
export function activeGusts(t: number): [Gust, Gust] {
  let k = Math.floor((t - GUST_FIRST) / GUST_PERIOD) + 1;
  while (k > -2 && gustStart(k) > t) k--;
  while (gustStart(k + 1) <= t) k++;
  return [gustAt(k, t), gustAt(k - 1, t)];
}

/** Field coordinate of a ground point (x right, z negative ahead of the camera). */
export function fieldU(x: number, z: number): number {
  return x / (Math.abs(z) + U_NEAR);
}

/**
 * Shape of a gust band: du = u - front (positive = not reached yet). A short leading edge, a
 * longer tail and a small rebound after it passes.
 */
export function gustProfile(du: number, width: number): number {
  const lead = Math.exp(-((Math.max(du, 0) / (width * 0.55)) ** 2));
  const tail = Math.exp(-((Math.min(du, 0) / (width * 1.5)) ** 2));
  const g = du > 0 ? lead : tail;
  return g - 0.22 * Math.exp(-(((du + width * 2.6) / (width * 0.9)) ** 2));
}

/** Gust strength at a ground point (the same sum the shaders make). */
export function gustStrengthAt(x: number, z: number, gusts: readonly Gust[]): number {
  const u = fieldU(x, z);
  let s = 0;
  for (const g of gusts) s += g.strength * gustProfile(u - g.front, g.width);
  return s;
}
