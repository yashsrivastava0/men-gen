import { GUST_FROM, GUST_SPEED, type Gust, hash01, U_NEAR } from "./wind";

/** Field units (see wind.ts) around the centre where the phone stands: no petal shows there. */
export const PHONE_CLEAR_U = 0.2;

export interface Particle {
  x: number;
  y: number;
  z: number;
  /** Half size, metres. */
  size: number;
  /** 0..1 opacity (0 = hidden). */
  alpha: number;
  turn: number;
  /** 0..1 width as it tumbles. */
  squash: number;
  /** Index into the colour list. */
  colour: number;
}

const HIDDEN: Particle = { x: 0, y: -50, z: 0, size: 0, alpha: 0, turn: 0, squash: 1, colour: 0 };

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * Petal slot i at scene time t. Slots alternate between the two newest gusts; each petal starts
 * in the meadow on the left or right side (never the middle), is lifted when its gust reaches it,
 * drifts a little with the wind and settles, fading out before it could reach the phone.
 */
export function petalAt(i: number, t: number, gusts: readonly Gust[]): Particle {
  const g = gusts[i % 2];
  if (!g || g.index < 0) return HIDDEN;
  const h = (n: number) => hash01(g.index * 7919 + i * 131 + n);
  const right = h(1) < 0.55;
  const u0 = right ? 0.3 + 0.65 * h(2) : -(0.48 + 0.47 * h(2));
  const d0 = 3 + 10 * h(3);
  const x0 = u0 * (d0 + U_NEAR);
  const born = g.start + (u0 - GUST_FROM) / GUST_SPEED + 0.15;
  const life = 3 + 1.6 * h(4);
  const age = t - born;
  if (age < 0 || age > life) return HIDDEN;
  const vx = 0.45 + 0.6 * h(5);
  const rise = 0.5 + 1.1 * h(6);
  const x = x0 + vx * age + 0.12 * Math.sin(age * 2.9 + h(7) * 6.28);
  const y =
    0.25 + rise * (1 - Math.exp(-age * 1.5)) - 0.05 * age * age + 0.05 * Math.sin(age * 4.1 + h(8) * 6.28);
  const z = -d0 + 0.35 * (h(9) - 0.5) * age;
  const u = x / (Math.abs(z) + U_NEAR);
  const fade = smooth(0, 0.35, age) * (1 - smooth(life - 0.9, life, age));
  const clear = smooth(PHONE_CLEAR_U, PHONE_CLEAR_U + 0.1, Math.abs(u));
  return {
    x,
    y: Math.max(0.05, y),
    z,
    size: 0.014 + 0.008 * h(10),
    alpha: fade * clear,
    turn: h(11) * 6.28 + age * (1.2 + 2 * h(12)),
    squash: Math.max(0.18, Math.abs(Math.cos(age * (2 + 2.5 * h(13)) + h(14) * 6.28))),
    colour: Math.floor(h(15) * 3),
  };
}

/** Firefly i at time t: a slow wander above the grass and a soft blink every few seconds. */
export function fireflyAt(i: number, t: number): Particle {
  const h = (n: number) => hash01(i * 104729 + n * 7);
  const right = h(1) < 0.5;
  const u = (right ? 1 : -1) * (0.24 + 0.75 * h(2));
  const d = 2.6 + 13 * h(3);
  const x =
    u * (d + U_NEAR) +
    0.45 * Math.sin(t * (0.11 + 0.08 * h(4)) + h(5) * 6.28) +
    0.2 * Math.sin(t * (0.31 + 0.1 * h(6)) + h(7) * 6.28);
  const y = 0.3 + 0.75 * h(8) + 0.16 * Math.sin(t * (0.17 + 0.1 * h(9)) + h(10) * 6.28);
  const z = -d + 0.4 * Math.sin(t * (0.09 + 0.05 * h(11)) + h(12) * 6.28);
  const period = 3.6 + 3 * h(13);
  const ph = (t / period + h(14)) % 1;
  const blink = smooth(0, 0.18, ph) * (1 - smooth(0.3, 0.55, ph));
  return { x, y, z, size: 0.055 + 0.02 * h(15), alpha: blink, turn: 0, squash: 1, colour: 0 };
}
