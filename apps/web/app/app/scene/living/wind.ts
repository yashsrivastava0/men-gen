import { mix, PERIOD, sn, TAU } from "./math";

/** A passing pressure front, with irregular spacing and a short recovery. */
function puff(t: number, at: number, width: number): number {
  const q = (TAU * (t - at)) / PERIOD;
  return Math.exp((Math.cos(q) - 1) * (PERIOD / (TAU * width)) ** 2);
}

/**
 * The breeze at time `t` (seconds) and photo column `x`. It travels from left to right: a place
 * further right feels the same gust a moment later.
 */
export function air(t: number, x: number): number {
  const a = t - x * 0.00155;
  return (
    0.16 * sn(a, 4, 0.2) +
    0.115 * sn(a, 7, 0.63) +
    0.054 * sn(a, 13, 0.6) +
    1.07 * puff(a, 1.64, 0.74) +
    0.65 * puff(a, 5.7, 0.61) +
    1.13 * puff(a, 10.2, 1.06) +
    0.45 * puff(a, 13.7, 0.49) +
    0.9 * puff(a, 17.4, 0.95) +
    0.39 * puff(a, 21.4, 0.6) -
    0.27
  );
}

/** Samples per second of a solved spring. */
const HZ = 120;

/**
 * A driven torsion spring around a plant's attachment point, solved in advance for one whole
 * period. Several warm-up cycles reach the periodic solution, so heading and velocity match at
 * the seam. Returns the bend at any time `t` (seconds), interpolated between samples.
 */
export function spring(
  x: number,
  rate: number,
  damping: number,
  delay: number,
  flutter: number,
  phase = 0,
): (t: number) => number {
  const n = HZ * PERIOD;
  const samples = new Float32Array(n);
  const omega = TAU * rate;
  let pos = 0;
  let v = 0;
  for (let i = -n; i < n; i++) {
    const t = i / HZ - delay;
    const demand =
      air(t, x) + flutter * (sn(t, 17, phase) + 0.51 * sn(t, 25, 2 * phase) + 0.2 * sn(t, 39, 1.28));
    v += ((demand - pos) * omega * omega - 2 * omega * damping * v) / HZ;
    pos += v / HZ;
    if (i >= 0) samples[i] = pos;
  }
  return (t) => {
    const u = (((t * HZ) % n) + n) % n;
    const i = Math.floor(u);
    return mix(samples[i] ?? 0, samples[(i + 1) % n] ?? 0, u - i);
  };
}
