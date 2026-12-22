import { describe, expect, it } from "vitest";
import { PHASES } from "~/lib/phase";
import {
  blendPalettes,
  easeInOut,
  hexToLinear,
  linearToHex,
  PaletteBlender,
  PHASE_BLEND_SECONDS,
  PHASE_PALETTES,
  type RGB,
} from "~/scene/palette";

/** Hue in degrees (0..360) and saturation (0..1) of an sRGB hex colour. */
function hueSat(hex: string): [number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return [0, 0];
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, d / max];
}

describe("scene palette", () => {
  it("converts sRGB hex to linear light and back", () => {
    for (const hex of ["#000000", "#ffffff", "#1f6fd6", "#ffd28c", "#0b1a33"]) {
      expect(linearToHex(hexToLinear(hex))).toBe(hex);
    }
    expect(hexToLinear("#ffffff")).toEqual([1, 1, 1]);
    expect(() => hexToLinear("blue")).toThrow();
  });

  it("gives every light the same fields", () => {
    const keys = Object.keys(PHASE_PALETTES.day).sort();
    for (const phase of PHASES) expect(Object.keys(PHASE_PALETTES[phase]).sort()).toEqual(keys);
  });

  it("blends linearly between two lights", () => {
    const a = PHASE_PALETTES.day;
    const b = PHASE_PALETTES.night;
    expect(blendPalettes(a, b, 0)).toEqual(a);
    expect(blendPalettes(a, b, 1)).toEqual(b);
    const mid = blendPalettes(a, b, 0.5);
    expect(mid.stars).toBeCloseTo(0.5);
    const z: RGB = mid.zenith;
    expect(z[2]).toBeCloseTo((a.zenith[2] + b.zenith[2]) / 2);
    // clamped outside 0..1
    expect(blendPalettes(a, b, 2)).toEqual(b);
  });

  it("glides to a new light over 2.5 s without jumping", () => {
    const blender = new PaletteBlender("day");
    blender.set("night");
    expect(blender.current).toEqual(PHASE_PALETTES.day);
    blender.update(PHASE_BLEND_SECONDS / 2);
    expect(blender.current.night).toBeGreaterThan(0.3);
    expect(blender.current.night).toBeLessThan(0.7);
    // changing again mid-glide starts from where it is
    const here = blender.current.night;
    blender.set("golden");
    expect(blender.current.night).toBeCloseTo(here);
    for (let i = 0; i < 30; i++) blender.update(0.1);
    expect(blender.blending).toBe(false);
    expect(blender.current).toEqual(PHASE_PALETTES.golden);
    // instant (reduced motion)
    blender.set("dawn", true);
    expect(blender.current).toEqual(PHASE_PALETTES.dawn);
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
  });

  it("keeps every sky free of violet (the owner rejects purple)", () => {
    for (const phase of PHASES) {
      const p = PHASE_PALETTES[phase];
      for (const c of [p.zenith, p.upper, p.band, p.mountain, p.cloudBase]) {
        const [h, s] = hueSat(linearToHex(c));
        const violet = h > 228 && h < 330 && s > 0.15;
        expect(violet, `${phase} ${linearToHex(c)} hue ${h.toFixed(0)}`).toBe(false);
      }
    }
    // the day zenith is a clean cerulean / cobalt
    const [h] = hueSat(linearToHex(PHASE_PALETTES.day.zenith));
    expect(h).toBeGreaterThanOrEqual(205);
    expect(h).toBeLessThanOrEqual(220);
  });
});
