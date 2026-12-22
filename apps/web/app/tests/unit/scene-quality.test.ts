import { describe, expect, it } from "vitest";
import { initialTier, lowerTier, pixelRatioFor, shouldStepDown, TIERS } from "~/scene/quality";
import { pitchForHorizon, verticalFov } from "~/scene/rig";

const desktop = { coarsePointer: false, cores: 8, memoryGb: 8 };

describe("scene quality", () => {
  it("honours a fixed request", () => {
    expect(initialTier("low", desktop)).toBe("low");
    expect(initialTier("medium", desktop)).toBe("medium");
    expect(initialTier("high", { coarsePointer: true, cores: 2 })).toBe("high");
  });

  it("starts auto high on a capable desktop and lower on phones and small machines", () => {
    expect(initialTier("auto", desktop)).toBe("high");
    expect(initialTier("auto", { coarsePointer: true, cores: 4 })).toBe("low");
    expect(initialTier("auto", { coarsePointer: true, cores: 8 })).toBe("medium");
    expect(initialTier("auto", { coarsePointer: false, cores: 8, memoryGb: 4 })).toBe("medium");
    expect(initialTier("auto", { coarsePointer: false, cores: 4 })).toBe("medium");
    expect(initialTier("auto", { coarsePointer: false, cores: 0 })).toBe("high");
  });

  it("steps down one tier at a time", () => {
    expect(lowerTier("high")).toBe("medium");
    expect(lowerTier("medium")).toBe("low");
    expect(lowerTier("low")).toBeNull();
  });

  it("steps down only when frames are clearly slow, ignoring a few hitches", () => {
    const smooth = Array.from({ length: 90 }, () => 16.7);
    expect(shouldStepDown(smooth)).toBe(false);
    const hitches = [...smooth.slice(0, 82), ...Array.from({ length: 8 }, () => 120)];
    expect(shouldStepDown(hitches)).toBe(false);
    const slow = Array.from({ length: 90 }, (_, i) => (i % 2 ? 33.3 : 16.7));
    expect(shouldStepDown(slow)).toBe(true);
    // the average looks fine, but one frame in six misses the display: that is judder
    const judder = Array.from({ length: 90 }, (_, i) => (i % 6 === 0 ? 33.4 : 16.7));
    expect(shouldStepDown(judder)).toBe(true);
    // a 120 Hz display drawing every frame is not slow
    expect(shouldStepDown(Array.from({ length: 90 }, () => 8.3))).toBe(false);
    expect(shouldStepDown(Array.from({ length: 10 }, () => 50))).toBe(false);
  });

  it("caps the pixel ratio per tier", () => {
    expect(pixelRatioFor("low", 2)).toBe(1);
    expect(pixelRatioFor("medium", 2)).toBe(1.25);
    expect(pixelRatioFor("high", 2)).toBe(1.5);
    expect(pixelRatioFor("high", 1)).toBe(1);
    expect(pixelRatioFor("high", Number.NaN)).toBe(1);
    expect(TIERS.low.blades).toBeLessThan(TIERS.medium.blades);
    expect(TIERS.medium.blades).toBeLessThan(TIERS.high.blades);
  });

  it("frames the horizon where asked on any screen shape", () => {
    expect(verticalFov(16 / 9)).toBe(40);
    expect(verticalFov(390 / 844)).toBeGreaterThan(40);
    expect(verticalFov(390 / 844)).toBeLessThanOrEqual(62);
    for (const aspect of [390 / 844, 820 / 1180, 1440 / 900, 1366 / 650]) {
      const v = verticalFov(aspect);
      const pitch = pitchForHorizon(0.6, v);
      // horizon (elevation 0) lands 60 % down the screen
      const ndcY = Math.tan(-pitch) / Math.tan((v * Math.PI) / 180 / 2);
      expect((1 - ndcY) / 2).toBeCloseTo(0.6, 5);
    }
  });
});

describe("scene layout per tier", () => {
  it("thins the high layout for lower tiers, so stepping down never moves a plant", async () => {
    const { buildFlowers, subset } = await import("~/scene/field");
    const full = buildFlowers(TIERS.high.flowers);
    const low = subset(full, TIERS.low.flowers);
    expect(low.count).toBe(TIERS.low.flowers);
    const key = (b: Float32Array, i: number) => `${b[i * 4]}:${b[i * 4 + 1]}`;
    const all = new Set(Array.from({ length: full.count }, (_, i) => key(full.pos, i)));
    for (let i = 0; i < low.count; i++) expect(all.has(key(low.pos, i))).toBe(true);
    // still spread from near to far
    expect(low.pos[1]).toBeLessThan(low.pos[(low.count - 1) * 4 + 1] ?? 0);
    expect(subset(full, full.count)).toBe(full);
  });
});
