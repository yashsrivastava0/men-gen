import { describe, expect, it } from "vitest";
import {
  frameDue,
  frameInterval,
  IDLE_AFTER_S,
  PACE,
  type PaceState,
  pacedPixelRatio,
  UNFOCUSED_FPS,
} from "~/scene/pace";
import { shouldStepDown } from "~/scene/quality";

const at = (over: Partial<PaceState>): PaceState => ({
  mode: "hero",
  settling: false,
  idleSeconds: 0,
  focused: true,
  ...over,
});

describe("scene pace", () => {
  it("keeps the homepage at the display's full rate while anyone may be looking", () => {
    expect(frameInterval(at({ mode: "hero" }))).toBe(0);
    expect(frameInterval(at({ mode: "composing" }))).toBe(0);
    expect(frameInterval(at({ mode: "hero", idleSeconds: 600 }))).toBe(0);
    expect(frameInterval(at({ mode: "hero", focused: false }))).toBe(0);
  });

  it("halves the hero only in a window without focus that nobody moves over", () => {
    expect(frameInterval(at({ mode: "hero", focused: false, idleSeconds: IDLE_AFTER_S }))).toBeCloseTo(
      1000 / UNFOCUSED_FPS,
    );
  });

  it("draws calm pages at 30 fps, and at 20 fps when idle or unfocused", () => {
    for (const mode of ["workspace", "page"] as const) {
      expect(frameInterval(at({ mode }))).toBeCloseTo(1000 / 30);
      expect(frameInterval(at({ mode, idleSeconds: IDLE_AFTER_S + 1 }))).toBeCloseTo(1000 / 20);
      expect(frameInterval(at({ mode, focused: false }))).toBeCloseTo(1000 / 20);
    }
  });

  it("draws every frame while the camera glides, whatever the page", () => {
    for (const mode of Object.keys(PACE) as (keyof typeof PACE)[])
      expect(frameInterval(at({ mode, settling: true, idleSeconds: 99, focused: false }))).toBe(0);
  });

  it("lets a display frame count when it is a little early", () => {
    expect(frameDue(16.7, 0)).toBe(true);
    expect(frameDue(16.7, 1000 / 30)).toBe(false);
    expect(frameDue(33.2, 1000 / 30)).toBe(true);
    // a 120 Hz display: the fourth frame
    expect(frameDue(25, 1000 / 30)).toBe(false);
    expect(frameDue(33.3, 1000 / 30)).toBe(true);
  });

  it("lowers the workspace's pixel ratio only on dense screens", () => {
    expect(pacedPixelRatio(1, "workspace", 1)).toBe(1);
    expect(pacedPixelRatio(1.5, "hero", 2)).toBe(1.5);
    const dense = pacedPixelRatio(1.5, "workspace", 2);
    expect(dense).toBeLessThan(1.5);
    expect(dense).toBeGreaterThanOrEqual(1.125);
    // a 1.25 laptop screen never goes below 1
    expect(pacedPixelRatio(1.25, "workspace", 1.25)).toBeGreaterThanOrEqual(1);
  });

  it("judges paced frames against their own target, not against 60 fps", () => {
    const paced = Array.from({ length: 90 }, () => 33.4);
    expect(shouldStepDown(paced)).toBe(true);
    expect(shouldStepDown(paced, 1000 / 30)).toBe(false);
    // a calm page that cannot hold its 30 fps (every frame takes three display frames)
    const missing = Array.from({ length: 90 }, () => 50);
    expect(shouldStepDown(missing, 1000 / 30)).toBe(true);
  });
});
