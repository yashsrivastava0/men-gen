/** Small seeded random generator (mulberry32): the same seed always lays out the same meadow. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform value in [lo, hi). */
export function range(rand: () => number, lo: number, hi: number): number {
  return lo + (hi - lo) * rand();
}
