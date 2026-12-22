import { range, seeded } from "./random";

/**
 * Cumulus clouds. Each cloud's outline is a smooth union of "puffs" (circles on the sky) with
 * noise on top for the cauliflower edge; the sky shader lights the result as one soft volume (no
 * per-puff shading, so no seams), with a feathered, slightly flat base.
 *
 * Positions are angles on the sky (azimuth, elevation), so the clouds stay put when the camera
 * moves sideways and pan correctly when it turns. Inside a cloud, puffs are stored in units of the
 * cloud's height (base at y = 0, top near y = 1). Puffs go to the GPU as a float texture (one
 * texel per puff), so a cloud can have many without running into uniform limits.
 */

export const MAX_CLOUDS = 12;
export const MAX_PUFFS = 512;
export const MAX_PUFFS_PER_CLOUD = 56;
/**
 * Each cloud's puff union is baked once into a tile of a half-float texture (red: the outline,
 * green: a smoother body for lighting), so the sky pass samples it instead of looping the puffs.
 * A tile covers the cloud's box across and CLOUD_Y_MIN .. CLOUD_Y_MIN + CLOUD_Y_SPAN up.
 */
export const CLOUD_TILE_W = 192;
export const CLOUD_TILE_H = 112;
export const CLOUD_Y_MIN = -0.1;
export const CLOUD_Y_SPAN = 1.55;
/** Clouds wrap around within +-WRAP radians of straight ahead while they drift. */
export const CLOUD_WRAP = (88 * Math.PI) / 180;

const DEG = Math.PI / 180;

type Tower = readonly [centre: number, height: number, halfWidth: number];

interface CloudSpec {
  /** Azimuth of the centre, degrees (0 ahead, + right). */
  az: number;
  /** Elevation of the base, degrees (nearer clouds sit higher). */
  base: number;
  width: number;
  height: number;
  puffs: number;
  /** 0..1 aerial haze (far, low clouds are paler). */
  haze: number;
  /** Towers across the cloud (-1..1), each with a relative height and half-width. */
  towers: readonly Tower[];
}

/**
 * The art-directed layout for the hero framing (16:9, horizon at 60 %): two large, near cumulus
 * either side of the phone, middle-sized ones further out, small far ones low on the horizon, one
 * flat cloud high on the left, and two more off-screen that drift in over the minutes. Nothing big
 * sits behind the headline (elevations above about 12 degrees stay calm near the centre).
 */
const LAYOUT: readonly CloudSpec[] = [
  {
    az: 21,
    base: 3.3,
    width: 20,
    height: 9,
    puffs: 44,
    haze: 0.02,
    towers: [
      [-0.1, 1, 0.55],
      [0.45, 0.68, 0.48],
      [-0.6, 0.5, 0.4],
    ],
  },
  {
    az: -24,
    base: 3.7,
    width: 17,
    height: 6.6,
    puffs: 40,
    haze: 0.04,
    towers: [
      [0.22, 1, 0.58],
      [-0.48, 0.72, 0.5],
    ],
  },
  {
    az: 45,
    base: 2.3,
    width: 12,
    height: 4.4,
    puffs: 28,
    haze: 0.12,
    towers: [
      [0.3, 1, 0.6],
      [-0.42, 0.66, 0.5],
    ],
  },
  {
    az: -48,
    base: 2.5,
    width: 13,
    height: 5,
    puffs: 30,
    haze: 0.1,
    towers: [
      [-0.25, 1, 0.6],
      [0.45, 0.6, 0.45],
    ],
  },
  { az: -9, base: 0.75, width: 5.5, height: 1.5, puffs: 16, haze: 0.34, towers: [[0.1, 1, 0.8]] },
  { az: 6, base: 0.6, width: 4.2, height: 1.15, puffs: 14, haze: 0.4, towers: [[-0.2, 1, 0.8]] },
  { az: -33, base: 0.9, width: 4.6, height: 1.35, puffs: 14, haze: 0.32, towers: [[0, 1, 0.85]] },
  {
    az: 32,
    base: 0.8,
    width: 6.5,
    height: 1.7,
    puffs: 16,
    haze: 0.3,
    towers: [
      [-0.3, 1, 0.55],
      [0.4, 0.7, 0.5],
    ],
  },
  { az: -38, base: 11.6, width: 6.5, height: 1.4, puffs: 14, haze: 0.04, towers: [[0, 1, 1]] },
  {
    az: 72,
    base: 3,
    width: 17,
    height: 8,
    puffs: 40,
    haze: 0.04,
    towers: [
      [0, 1, 0.6],
      [0.55, 0.55, 0.4],
    ],
  },
  {
    az: -75,
    base: 3,
    width: 13,
    height: 6,
    puffs: 32,
    haze: 0.06,
    towers: [
      [-0.1, 1, 0.7],
      [0.6, 0.5, 0.4],
    ],
  },
];

export interface CloudData {
  /** vec4 per cloud: centre azimuth, base elevation, half width of its box, height (radians). */
  clouds: Float32Array;
  /** vec4 per cloud: first puff index, puff count, haze, noise seed. */
  info: Float32Array;
  /** RGBA per puff: x, y, radius (cloud-height units), unused. */
  puffs: Float32Array;
  count: number;
  puffCount: number;
}

/** Height of a cloud's top at x (-1..1 across the cloud), 0..1: the highest of its towers. */
export function cloudProfile(x: number, towers: readonly Tower[]): number {
  let top = 0;
  for (const [c, h, w] of towers) {
    const d = (x - c) / w;
    if (Math.abs(d) < 1) top = Math.max(top, h * (1 - d * d) ** 0.7);
  }
  return top;
}

export function buildClouds(seed = 11): CloudData {
  const rand = seeded(seed);
  const clouds = new Float32Array(MAX_CLOUDS * 4);
  const info = new Float32Array(MAX_CLOUDS * 4);
  const puffs = new Float32Array(MAX_PUFFS * 4);
  // Far (hazy) clouds first, near last: the shader paints in order, so near ones sit in front.
  const specs = [...LAYOUT].sort((a, b) => b.haze - a.haze).slice(0, MAX_CLOUDS);
  let p = 0;
  let c = 0;
  for (const spec of specs) {
    const count = Math.min(spec.puffs, MAX_PUFFS_PER_CLOUD, MAX_PUFFS - p);
    if (count < 6) break;
    const halfW = spec.width / spec.height / 2;
    const first = p;
    let extentX = 0;
    const put = (x: number, y: number, r: number, limit = count) => {
      if (p - first >= limit || p >= MAX_PUFFS) return;
      puffs[p * 4] = x;
      puffs[p * 4 + 1] = y;
      puffs[p * 4 + 2] = r;
      extentX = Math.max(extentX, Math.abs(x) + r);
      p++;
    };
    const top = (xn: number) => cloudProfile(xn, spec.towers);
    // wide puffs along the base, lower toward the ends
    const nBase = Math.max(3, Math.round(count * 0.18), Math.ceil(halfW / 0.3));
    const rBase = Math.min(halfW / (nBase * 0.78), 0.4);
    for (let i = 0; i < nBase; i++) {
      const t = i / (nBase - 1);
      const x = -halfW + rBase * 0.85 + t * (2 * halfW - rBase * 1.7) + range(rand, -0.04, 0.04);
      const r = rBase * range(rand, 0.8, 1.1) * Math.min(1, Math.max(0.45, top(x / halfW) * 2.2));
      put(x, r * 0.42, r);
    }
    // big puffs that fill each tower's body
    const nBody = Math.max(1, Math.round(count * 0.16));
    for (let i = 0; i < nBody; i++) {
      const xn = range(rand, -0.72, 0.72);
      const tp = top(xn);
      if (tp < 0.3) continue;
      const r = Math.min(0.42, halfW * 0.5, tp * 0.48) * range(rand, 0.85, 1.1);
      put(xn * halfW, Math.max(r * 0.55, tp * 0.55 - r * 0.2), r);
    }
    // billows tracing the towers' tops
    const nBill = Math.max(2, Math.round(count * 0.36));
    for (let i = 0; i < nBill; i++) {
      const xn = ((i + range(rand, 0.15, 0.85)) / nBill) * 2 - 1;
      const tp = top(xn * 0.98);
      if (tp < 0.12) continue;
      const r = Math.max(0.07, (0.25 - 0.07 * tp) * range(rand, 0.7, 1.2) * Math.min(1, tp * 2.5));
      put(xn * halfW * 0.98, Math.max(r * 0.5, tp - r * 0.95), r);
    }
    // fill any gap left inside the body (no holes through a cloud)
    const covered = (x: number, y: number) => {
      for (let k = first; k < p; k++) {
        const dx = x - (puffs[k * 4] ?? 0);
        const dy = y - (puffs[k * 4 + 1] ?? 0);
        const r = puffs[k * 4 + 2] ?? 0;
        if (dx * dx + dy * dy < r * r * 0.7) return true;
      }
      return false;
    };
    for (let gy = 0.12; gy < 0.95; gy += 0.14) {
      for (let gx = -0.9; gx <= 0.9; gx += 0.12) {
        const tp = top(gx);
        if (gy > tp * 0.82 || covered(gx * halfW, gy)) continue;
        put(gx * halfW, gy, Math.max(0.1, Math.min(0.26, tp * 0.4)), MAX_PUFFS_PER_CLOUD);
      }
    }
    // small bumps on the outline (the cauliflower) until the cloud's puff budget is used
    let guard = 0;
    while (p - first < count && guard++ < 400) {
      const xn = range(rand, -0.95, 0.95);
      const tp = top(xn);
      if (tp < 0.15) continue;
      const r = range(rand, 0.05, 0.11);
      put(xn * halfW, Math.max(r, tp - r * 0.5 + range(rand, -0.05, 0.02)), r);
    }
    clouds[c * 4] = spec.az * DEG;
    clouds[c * 4 + 1] = spec.base * DEG;
    clouds[c * 4 + 2] = (extentX + 0.25) * spec.height * DEG;
    clouds[c * 4 + 3] = spec.height * DEG;
    info[c * 4] = first;
    info[c * 4 + 1] = p - first;
    info[c * 4 + 2] = spec.haze;
    info[c * 4 + 3] = range(rand, 0, 50);
    c++;
  }
  return { clouds, info, puffs, count: c, puffCount: p };
}
