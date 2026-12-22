import { range, seeded } from "./random";

/**
 * Cumulus clouds as groups of "puffs" (spheres seen from the side). The sky shader unions the
 * puffs into one soft shape per cloud, bends its edge with noise, lights each puff as a sphere and
 * flattens the base, which gives the crisp, sunlit tops and shaded bases of a summer sky.
 *
 * Positions are angles on the sky (azimuth, elevation), so the clouds stay put when the camera
 * moves sideways and pan correctly when it turns. Inside a cloud, puffs are stored in units of the
 * cloud's height (base at y = 0, top near y = 1).
 */

export const MAX_CLOUDS = 12;
export const MAX_PUFFS = 132;
export const MAX_PUFFS_PER_CLOUD = 16;
/** Clouds wrap around within +-WRAP radians of straight ahead while they drift. */
export const CLOUD_WRAP = (88 * Math.PI) / 180;

const DEG = Math.PI / 180;

interface CloudSpec {
  /** Azimuth of the centre, degrees (0 ahead, + right). */
  az: number;
  /** Elevation of the flat base, degrees. */
  base: number;
  width: number;
  height: number;
  puffs: number;
  /** 0..1 aerial haze (far, low clouds are paler). */
  haze: number;
  /** Where the top peaks, -1 (left) .. 1 (right). */
  peak: number;
}

/**
 * The art-directed layout for the hero framing (16:9, horizon at 60 %): a tall cumulus right of
 * the phone, a lower bank on the left, small clouds along the horizon, two light ones high in the
 * corners, and two more off-screen that drift in over the minutes. Nothing big sits behind the
 * headline (elevations above about 12 degrees stay calm).
 */
const LAYOUT: readonly CloudSpec[] = [
  { az: 25, base: 1.9, width: 17, height: 9.6, puffs: 16, haze: 0.06, peak: -0.15 },
  { az: -26, base: 2.3, width: 15, height: 6.4, puffs: 15, haze: 0.08, peak: 0.25 },
  { az: -8, base: 1.4, width: 9, height: 3.2, puffs: 10, haze: 0.22, peak: 0.1 },
  { az: 7.5, base: 1.1, width: 6.5, height: 2.1, puffs: 8, haze: 0.28, peak: -0.2 },
  { az: 46, base: 1.3, width: 12, height: 4.4, puffs: 11, haze: 0.16, peak: 0.3 },
  { az: -48, base: 1.6, width: 13, height: 5.2, puffs: 12, haze: 0.14, peak: -0.25 },
  { az: -39, base: 11.2, width: 6.5, height: 1.5, puffs: 8, haze: 0.04, peak: 0 },
  { az: 38, base: 13.4, width: 5, height: 1.2, puffs: 7, haze: 0.04, peak: 0 },
  { az: 70, base: 2.6, width: 16, height: 8.2, puffs: 15, haze: 0.08, peak: 0.1 },
  { az: -74, base: 2.2, width: 12, height: 6, puffs: 13, haze: 0.1, peak: -0.1 },
];

export interface CloudData {
  /** vec4 per cloud: centre azimuth, base elevation, half width, height (radians). */
  clouds: Float32Array;
  /** vec4 per cloud: first puff index, puff count, haze, noise seed. */
  info: Float32Array;
  /** vec4 per puff: x, y, radius (cloud-height units), depth offset. */
  puffs: Float32Array;
  count: number;
  puffCount: number;
}

/** The dome a cloud's top follows, 0..1 across x in -1..1. */
function dome(x: number, peak: number): number {
  const d = Math.abs(x - peak) / (1 + Math.abs(peak));
  return Math.max(0, 1 - d ** 2.1) ** 0.65;
}

export function buildClouds(seed = 11): CloudData {
  const rand = seeded(seed);
  const clouds = new Float32Array(MAX_CLOUDS * 4);
  const info = new Float32Array(MAX_CLOUDS * 4);
  const puffs = new Float32Array(MAX_PUFFS * 4);
  // Small clouds first, big last: the shader paints in order, so big ones sit in front.
  const specs = [...LAYOUT].sort((a, b) => a.height - b.height).slice(0, MAX_CLOUDS);
  let p = 0;
  let c = 0;
  for (const spec of specs) {
    const count = Math.min(spec.puffs, MAX_PUFFS_PER_CLOUD, MAX_PUFFS - p);
    if (count < 3) break;
    const halfW = spec.width / spec.height / 2; // half width in cloud-height units
    const first = p;
    const put = (x: number, y: number, r: number, z: number) => {
      puffs[p * 4] = x;
      puffs[p * 4 + 1] = y;
      puffs[p * 4 + 2] = r;
      puffs[p * 4 + 3] = z;
      p++;
    };
    // a row of wide puffs along the flat base
    const nBase = Math.max(3, Math.round(count * 0.34));
    const rBase = Math.min(halfW / (nBase * 0.82), 0.5);
    for (let i = 0; i < nBase; i++) {
      const t = nBase === 1 ? 0 : i / (nBase - 1);
      const x = (-halfW + rBase * 0.9 + t * (2 * halfW - rBase * 1.8)) * range(rand, 0.96, 1.04);
      const r = rBase * range(rand, 0.85, 1.1);
      put(x, r * 0.5, r, range(rand, -0.05, 0.05));
    }
    // a few big puffs that fill the body between the base and the top
    const nBody = Math.max(1, Math.round(count * 0.2));
    for (let i = 0; i < nBody; i++) {
      const t = nBody === 1 ? 0.5 : i / (nBody - 1);
      const xn = (t * 2 - 1) * 0.55 + spec.peak * 0.3 + range(rand, -0.06, 0.06);
      const top = dome(xn, spec.peak);
      const r = Math.min(0.46, halfW * 0.55) * range(rand, 0.9, 1.08);
      put(xn * halfW, Math.max(r * 0.6, top * 0.72 - r * 0.55), r, range(rand, -0.2, -0.05));
    }
    // billows that trace the dome, smaller toward the top (the cauliflower)
    const rest = count - nBase - nBody;
    for (let i = 0; i < rest; i++) {
      const t = rest === 1 ? 0.5 : i / (rest - 1);
      const xn = (t * 2 - 1) * 0.86 + range(rand, -0.08, 0.08);
      const top = dome(xn, spec.peak);
      const r = Math.max(0.09, (0.34 - 0.12 * top) * range(rand, 0.8, 1.12) * Math.min(1, top + 0.35));
      const y = Math.max(r * 0.55, top - r * 0.92);
      put(xn * halfW, y, r, range(rand, -0.12, 0.14));
    }
    clouds[c * 4] = spec.az * DEG;
    clouds[c * 4 + 1] = spec.base * DEG;
    clouds[c * 4 + 2] = (spec.width / 2) * DEG;
    clouds[c * 4 + 3] = spec.height * DEG;
    info[c * 4] = first;
    info[c * 4 + 1] = p - first;
    info[c * 4 + 2] = spec.haze;
    info[c * 4 + 3] = range(rand, 0, 50);
    c++;
  }
  return { clouds, info, puffs, count: c, puffCount: p };
}
