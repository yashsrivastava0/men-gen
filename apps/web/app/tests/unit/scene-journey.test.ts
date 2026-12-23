import { describe, expect, it } from "vitest";
import { JOURNEY_KEYS, journeyOffsets } from "~/scene/rig";

const steps = Array.from({ length: 201 }, (_, i) => i / 200);

describe("scene scroll journey", () => {
  it("starts where the hero is framed and passes through every key", () => {
    expect(journeyOffsets(0)).toEqual({ forward: 0, down: 0, horizon: 0 });
    for (const [p, forward, down, horizon] of JOURNEY_KEYS) {
      const j = journeyOffsets(p);
      expect(j.forward).toBeCloseTo(forward, 6);
      expect(j.down).toBeCloseTo(down, 6);
      expect(j.horizon).toBeCloseTo(horizon, 6);
    }
  });

  it("only ever walks forward, and never overshoots its keys", () => {
    let last = -1;
    const downs = JOURNEY_KEYS.map((k) => k[2]);
    const horizons = JOURNEY_KEYS.map((k) => k[3]);
    for (const p of steps) {
      const j = journeyOffsets(p);
      expect(j.forward).toBeGreaterThanOrEqual(last);
      last = j.forward;
      expect(j.down).toBeGreaterThanOrEqual(Math.min(...downs) - 1e-9);
      expect(j.down).toBeLessThanOrEqual(Math.max(...downs) + 1e-9);
      expect(j.horizon).toBeGreaterThanOrEqual(Math.min(...horizons) - 1e-9);
      expect(j.horizon).toBeLessThanOrEqual(Math.max(...horizons) + 1e-9);
    }
  });

  it("moves smoothly: no jump between neighbouring scroll positions", () => {
    for (let i = 1; i < steps.length; i++) {
      const a = journeyOffsets(steps[i - 1] ?? 0);
      const b = journeyOffsets(steps[i] ?? 0);
      expect(Math.abs(b.forward - a.forward)).toBeLessThan(0.05);
      expect(Math.abs(b.horizon - a.horizon)).toBeLessThan(0.01);
    }
  });

  it("ends looking up, so the last call to action sits on open sky", () => {
    const end = journeyOffsets(1);
    // the hero puts the horizon 60 % down the screen; the end puts it well below the text
    expect(0.6 + end.horizon).toBeGreaterThan(0.72);
    expect(end.down).toBeLessThanOrEqual(0.05);
  });

  it("clamps progress outside 0..1 and ignores bad input", () => {
    expect(journeyOffsets(-1)).toEqual(journeyOffsets(0));
    expect(journeyOffsets(2)).toEqual(journeyOffsets(1));
    expect(journeyOffsets(Number.NaN)).toEqual(journeyOffsets(0));
  });
});
