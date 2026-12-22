import { range, seeded } from "./random";

/** The instanced field reaches from just in front of the camera to this far (metres). */
export const FIELD_NEAR = 1.4;
export const FIELD_FAR = 72;

export interface PlantBuffers {
  /** vec4 per plant: across (-1..1), distance (m), yaw, seed. */
  pos: Float32Array;
  /** vec4 per plant: height (m), width (m), natural lean (rad), tint. */
  shape: Float32Array;
  count: number;
}

export interface FlowerBuffers extends PlantBuffers {
  /** vec4 per flower: type (0 daisy, 1 buttercup, 2 coral cosmos, 3 pink cosmos, 4 cornflower), head radius (m), tilt toward the viewer (0..1), variant. */
  flower: Float32Array;
}

/**
 * Grass blades, stratified by log distance so every band of the screen gets a fair share and the
 * buffer runs near to far (near blades draw first, so the depth test skips hidden pixels).
 */
export function buildBlades(count: number, seed = 1): PlantBuffers {
  const rand = seeded(seed);
  const pos = new Float32Array(count * 4);
  const shape = new Float32Array(count * 4);
  const ratio = FIELD_FAR / FIELD_NEAR;
  for (let i = 0; i < count; i++) {
    const r = (i + rand()) / count;
    const d = FIELD_NEAR * ratio ** r;
    pos[i * 4] = rand() * 2 - 1;
    pos[i * 4 + 1] = d;
    pos[i * 4 + 2] = rand() * Math.PI * 2;
    pos[i * 4 + 3] = rand();
    shape[i * 4] = range(rand, 0.26, 0.58);
    shape[i * 4 + 1] = range(rand, 0.008, 0.014) * (1 + d / 22);
    shape[i * 4 + 2] = range(rand, 0.12, 0.6);
    shape[i * 4 + 3] = rand();
  }
  return { pos, shape, count };
}

interface FlowerKind {
  weight: number;
  height: [number, number];
  head: [number, number];
}

/** Daisies, buttercups, coral and pink cosmos, cornflowers. Colours live in the palette module. */
export const FLOWER_KINDS: readonly FlowerKind[] = [
  { weight: 0.34, height: [0.32, 0.52], head: [0.024, 0.032] },
  { weight: 0.26, height: [0.3, 0.52], head: [0.016, 0.021] },
  { weight: 0.14, height: [0.55, 0.85], head: [0.038, 0.05] },
  { weight: 0.14, height: [0.55, 0.85], head: [0.038, 0.05] },
  { weight: 0.12, height: [0.42, 0.66], head: [0.022, 0.029] },
];

/** Pick a flower kind for a place on the field: kinds grow in drifts, not evenly mixed. */
export function flowerKindAt(across: number, logDepth: number, phases: readonly number[]): number {
  let best = 0;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < FLOWER_KINDS.length; k++) {
    const kind = FLOWER_KINDS[k];
    if (!kind) continue;
    const ph = phases[k] ?? 0;
    const drift =
      Math.sin(across * 4.1 + ph) +
      Math.sin(logDepth * 2.3 + ph * 1.7) +
      Math.sin((across + logDepth) * 3.1 + ph * 2.3);
    const score = drift * 0.5 + Math.log(kind.weight) * 1.2;
    if (score > bestScore) {
      bestScore = score;
      best = k;
    }
  }
  return best;
}

export function buildFlowers(count: number, seed = 2): FlowerBuffers {
  const rand = seeded(seed);
  const pos = new Float32Array(count * 4);
  const shape = new Float32Array(count * 4);
  const flower = new Float32Array(count * 4);
  const near = 2.0;
  const far = 48;
  const phases = FLOWER_KINDS.map(() => rand() * Math.PI * 2);
  const ratio = far / near;
  let i = 0;
  let guard = 0;
  while (i < count && guard < count * 20) {
    guard++;
    const r = (i + rand()) / count;
    const d = near * ratio ** r;
    const across = rand() * 2 - 1;
    const logD = Math.log(d);
    // drifts of flowers with quieter grass between them
    const presence = Math.sin(across * 5.3 + logD * 1.9) + Math.sin(across * 2.2 - logD * 3.1 + 1.3);
    if (presence < -0.55 && rand() < 0.8) continue;
    let k = flowerKindAt(across, logD, phases);
    if (rand() < 0.22) k = Math.floor(rand() * FLOWER_KINDS.length);
    const kind = FLOWER_KINDS[k] ?? FLOWER_KINDS[0];
    if (!kind) break;
    pos[i * 4] = across;
    pos[i * 4 + 1] = d;
    pos[i * 4 + 2] = rand() * Math.PI * 2;
    pos[i * 4 + 3] = rand();
    shape[i * 4] = range(rand, kind.height[0], kind.height[1]);
    shape[i * 4 + 1] = range(rand, 0.004, 0.006);
    shape[i * 4 + 2] = range(rand, 0.04, 0.28);
    shape[i * 4 + 3] = rand();
    flower[i * 4] = k;
    flower[i * 4 + 1] = range(rand, kind.head[0], kind.head[1]);
    flower[i * 4 + 2] = range(rand, 0.35, 0.85);
    flower[i * 4 + 3] = rand();
    i++;
  }
  return { pos, shape, flower, count: i };
}

/**
 * Big plants right in front of the lens, in the two bottom corners only, drawn out of focus.
 * Left ones lean left and right ones lean right, so they frame the picture.
 */
export function buildForeground(count: number, seed = 3): { blades: PlantBuffers; flowers: FlowerBuffers } {
  const rand = seeded(seed);
  const nFlowers = Math.max(2, Math.round(count / 7));
  const nBlades = Math.max(0, count - nFlowers);
  const blades: PlantBuffers = {
    pos: new Float32Array(nBlades * 4),
    shape: new Float32Array(nBlades * 4),
    count: nBlades,
  };
  for (let i = 0; i < nBlades; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const across = side * range(rand, 0.62, 1.12);
    blades.pos[i * 4] = across;
    blades.pos[i * 4 + 1] = range(rand, 1.15, 2.3);
    blades.pos[i * 4 + 2] = (side < 0 ? Math.PI : 0) + range(rand, -0.7, 0.7);
    blades.pos[i * 4 + 3] = rand();
    blades.shape[i * 4] = range(rand, 0.72, 1.08);
    blades.shape[i * 4 + 1] = range(rand, 0.014, 0.026);
    blades.shape[i * 4 + 2] = range(rand, 0.2, 0.55);
    blades.shape[i * 4 + 3] = rand();
  }
  const flowers: FlowerBuffers = {
    pos: new Float32Array(nFlowers * 4),
    shape: new Float32Array(nFlowers * 4),
    flower: new Float32Array(nFlowers * 4),
    count: nFlowers,
  };
  const kinds = [2, 0, 3, 0, 1, 2, 4];
  for (let i = 0; i < nFlowers; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    flowers.pos[i * 4] = side * range(rand, 0.68, 1.0);
    flowers.pos[i * 4 + 1] = range(rand, 1.5, 2.4);
    flowers.pos[i * 4 + 2] = (side < 0 ? Math.PI : 0) + range(rand, -0.5, 0.5);
    flowers.pos[i * 4 + 3] = rand();
    flowers.shape[i * 4] = range(rand, 0.82, 1.02);
    flowers.shape[i * 4 + 1] = range(rand, 0.006, 0.009);
    flowers.shape[i * 4 + 2] = range(rand, 0.1, 0.3);
    flowers.shape[i * 4 + 3] = rand();
    flowers.flower[i * 4] = kinds[i % kinds.length] ?? 0;
    flowers.flower[i * 4 + 1] = range(rand, 0.045, 0.065);
    flowers.flower[i * 4 + 2] = range(rand, 0.5, 0.85);
    flowers.flower[i * 4 + 3] = rand();
  }
  return { blades, flowers };
}

/**
 * An evenly thinned subset of a layout (every k-th plant, near to far). Lower quality tiers use a
 * subset of the high layout, so stepping down only removes plants; nothing jumps.
 */
export function subset<T extends PlantBuffers>(full: T, count: number): T {
  const n = Math.max(0, Math.min(full.count, Math.round(count)));
  if (n === full.count) return full;
  const pick = (src: Float32Array) => {
    const out = new Float32Array(n * 4);
    for (let j = 0; j < n; j++) {
      const i = Math.floor((j * full.count) / n);
      out.set(src.subarray(i * 4, i * 4 + 4), j * 4);
    }
    return out;
  };
  const out: PlantBuffers & { flower?: Float32Array } = {
    pos: pick(full.pos),
    shape: pick(full.shape),
    count: n,
  };
  if ("flower" in full && full.flower instanceof Float32Array) out.flower = pick(full.flower);
  return out as T;
}
