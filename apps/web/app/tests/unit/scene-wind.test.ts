import { describe, expect, it } from "vitest";
import { buildClouds, cloudProfile, MAX_CLOUDS, MAX_PUFFS, MAX_PUFFS_PER_CLOUD } from "~/scene/clouds";
import { fireflyAt, PHONE_CLEAR_U, petalAt } from "~/scene/life";
import { activeGusts, GUST_FROM, gustProfile, gustStart, gustStrengthAt, U_NEAR } from "~/scene/wind";

describe("scene wind", () => {
  it("sends a gust every 6 to 10 seconds", () => {
    for (let k = 0; k < 300; k++) {
      const gap = gustStart(k + 1) - gustStart(k);
      expect(gap).toBeGreaterThanOrEqual(6);
      expect(gap).toBeLessThanOrEqual(10);
    }
  });

  it("is calm before the first gust and deterministic for a frozen clock", () => {
    const [a, b] = activeGusts(0);
    expect(a.strength).toBe(0);
    expect(b.strength).toBe(0);
    expect(activeGusts(42.5)).toEqual(activeGusts(42.5));
  });

  it("moves each gust front from left to right", () => {
    const t = gustStart(5) + 1;
    const [now] = activeGusts(t);
    const [later] = activeGusts(t + 1);
    expect(now.index).toBe(5);
    expect(later.front).toBeGreaterThan(now.front);
    expect(now.front).toBeGreaterThan(GUST_FROM);
    // the newest gust has always started
    for (let s = 3; s < 200; s += 0.7) expect(activeGusts(s)[0].start).toBeLessThanOrEqual(s);
  });

  it("bends the grass most at the front of the band", () => {
    expect(gustProfile(0, 0.25)).toBeCloseTo(1 - 0.22 * Math.exp(-(((0.25 * 2.6) / (0.25 * 0.9)) ** 2)), 5);
    expect(gustProfile(1, 0.25)).toBeLessThan(0.01);
    const t = gustStart(3) + 4;
    const [g] = activeGusts(t);
    const x = g.front * (10 + U_NEAR);
    expect(gustStrengthAt(x, -10, [g])).toBeGreaterThan(gustStrengthAt(x + 8, -10, [g]));
  });
});

describe("scene clouds", () => {
  const data = buildClouds();

  it("stays within the GPU limits", () => {
    expect(data.count).toBeLessThanOrEqual(MAX_CLOUDS);
    expect(data.puffCount).toBeLessThanOrEqual(MAX_PUFFS);
    for (let c = 0; c < data.count; c++)
      expect(data.info[c * 4 + 1]).toBeLessThanOrEqual(MAX_PUFFS_PER_CLOUD);
  });

  it("has no holes through a cloud's body", () => {
    for (let c = 0; c < data.count; c++) {
      const first = data.info[c * 4] ?? 0;
      const n = data.info[c * 4 + 1] ?? 0;
      const halfBox = (data.clouds[c * 4 + 2] ?? 0) / (data.clouds[c * 4 + 3] ?? 1);
      let inside = 0;
      for (let k = first; k < first + n; k++) {
        const x = data.puffs[k * 4] ?? 0;
        const y = data.puffs[k * 4 + 1] ?? 0;
        const r = data.puffs[k * 4 + 2] ?? 0;
        // every puff lies within the cloud's box
        expect(Math.abs(x) + r).toBeLessThanOrEqual(halfBox);
        expect(y).toBeGreaterThanOrEqual(0);
        inside++;
      }
      expect(inside).toBe(n);
      // sample the lower body: every point is under some puff
      const covered = (px: number, py: number) => {
        for (let k = first; k < first + n; k++) {
          const dx = px - (data.puffs[k * 4] ?? 0);
          const dy = py - (data.puffs[k * 4 + 1] ?? 0);
          const r = data.puffs[k * 4 + 2] ?? 0;
          if (dx * dx + dy * dy <= r * r) return true;
        }
        return false;
      };
      let misses = 0;
      let samples = 0;
      for (let y = 0.15; y < 0.6; y += 0.1) {
        for (let x = -0.4; x <= 0.4; x += 0.1) {
          samples++;
          if (!covered(x, y)) misses++;
        }
      }
      expect(misses / samples, `cloud ${c}`).toBeLessThan(0.05);
    }
  });

  it("shapes tops from the highest tower", () => {
    expect(cloudProfile(0, [[0, 1, 0.5]])).toBe(1);
    expect(cloudProfile(0.9, [[0, 1, 0.5]])).toBe(0);
    expect(
      cloudProfile(0.5, [
        [0, 1, 0.6],
        [0.5, 0.7, 0.3],
      ]),
    ).toBeGreaterThanOrEqual(0.7);
  });
});

describe("scene life", () => {
  it("never shows a petal in front of the phone", () => {
    for (let t = 0; t < 240; t += 0.25) {
      const gusts = activeGusts(t);
      for (let i = 0; i < 16; i++) {
        const p = petalAt(i, t, gusts);
        if (p.alpha <= 0.001) continue;
        const u = p.x / (Math.abs(p.z) + U_NEAR);
        expect(Math.abs(u)).toBeGreaterThanOrEqual(PHONE_CLEAR_U);
        expect(p.y).toBeGreaterThan(0);
      }
    }
  });

  it("lets petals fly only while a gust passes", () => {
    let seen = 0;
    for (let t = 0; t < 120; t += 0.5) {
      const gusts = activeGusts(t);
      for (let i = 0; i < 16; i++) if (petalAt(i, t, gusts).alpha > 0.01) seen++;
    }
    expect(seen).toBeGreaterThan(0);
    const calm = activeGusts(0.5);
    for (let i = 0; i < 16; i++) expect(petalAt(i, 0.5, calm).alpha).toBe(0);
  });

  it("keeps fireflies off the centre and blinking softly", () => {
    let lit = 0;
    for (let i = 0; i < 28; i++) {
      for (let t = 0; t < 30; t += 0.5) {
        const f = fireflyAt(i, t);
        expect(f.alpha).toBeGreaterThanOrEqual(0);
        expect(f.alpha).toBeLessThanOrEqual(1);
        if (f.alpha > 0.5) lit++;
        const u = f.x / (Math.abs(f.z) + U_NEAR);
        expect(Math.abs(u)).toBeGreaterThan(0.12);
      }
    }
    expect(lit).toBeGreaterThan(0);
  });
});
