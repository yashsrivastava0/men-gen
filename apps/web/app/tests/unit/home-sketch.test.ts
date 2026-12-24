import { describe, expect, it } from "vitest";
import { phoneMask } from "~/components/home/motion";
import { revealFor, sketchFor } from "~/components/home/sketch";
import { CARDS, HOME_CARD } from "~/demo/recordings";

describe("revealFor", () => {
  it("shows the whole screen when nothing is typed", () => {
    expect(revealFor(0, 9)).toBe(9);
  });
  it("starts with the top of the app and grows with the text", () => {
    expect(revealFor(1, 9)).toBe(2);
    expect(revealFor(12, 9)).toBe(4);
    expect(revealFor(29, 9)).toBe(6);
  });
  it("never goes past the screen", () => {
    expect(revealFor(500, 9)).toBe(9);
    expect(revealFor(5, 0)).toBe(0);
  });
  it("never shrinks as more is typed", () => {
    let last = 0;
    for (let n = 1; n < 80; n++) {
      const r = revealFor(n, 8);
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
  });
});

describe("sketchFor", () => {
  it("picks the example for an idea it knows, on its main screen", () => {
    const s = sketchFor("A menu for my restaurant so guests can order at the table");
    expect(s.key).toBe(`example:${HOME_CARD.slug}`);
    expect(s.example).toBe(true);
    expect(s.screenId).toBe(HOME_CARD.drawing.heroScreen);
  });

  it("matches every example's own idea to that example", () => {
    for (const c of CARDS) expect(sketchFor(c.idea).key).toBe(`example:${c.slug}`);
  });

  it("draws a neutral sketch with the person's own title when nothing fits", () => {
    const s = sketchFor("A diary for beekeepers");
    expect(s.key).toBe("first");
    expect(s.example).toBe(false);
    expect(s.model.appName).toBe(s.title);
    expect(s.title.toLowerCase()).toContain("beekeepers");
    expect(s.total).toBeGreaterThan(3);
  });

  it("reveals more of the sketch as the idea grows", () => {
    const short = sketchFor("restaurant");
    const long = sketchFor("Let guests of our restaurant order from the table and pay on their phone");
    expect(short.key).toBe(long.key);
    expect(short.reveal).toBeLessThan(long.reveal);
    expect(long.reveal).toBeLessThanOrEqual(long.total);
  });
});

describe("phoneMask", () => {
  it("is removed while composing, so the phone's shadow is not clipped", () => {
    expect(phoneMask(0)).toBe("none");
    expect(phoneMask(0.004)).toBe("none");
  });
  it("fades the base of the phone in the first screen", () => {
    expect(phoneMask(1)).toMatch(/^linear-gradient\(to bottom, #000 calc\(100% - 104px \* 1\.000\)/);
  });
});
