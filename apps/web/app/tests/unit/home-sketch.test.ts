import { describe, expect, it } from "vitest";
import { phoneMask } from "~/components/home/motion";
import { SHOWCASE } from "~/components/home/showcase";
import { keywordHits, revealFor, sketchFor } from "~/components/home/sketch";
import { HOME_SCENARIO } from "~/demo";

describe("keywordHits", () => {
  it("counts each keyword once, ignoring case", () => {
    expect(keywordHits("Let members book YOGA classes", ["yoga", "class", "gym"])).toBe(2);
    expect(keywordHits("", ["yoga"])).toBe(0);
    expect(keywordHits("yoga", [""])).toBe(0);
  });
});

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
  it("picks the demo scenario for an idea it knows", () => {
    const s = sketchFor("A menu for my restaurant so guests can order at the table");
    expect(s.key).toBe(`scenario:${HOME_SCENARIO.id}`);
    expect(s.screenId).toBe(HOME_SCENARIO.heroScreen);
  });

  it("prefers a full demo scenario when one exists for the idea", () => {
    const s = sketchFor("Let members book yoga classes");
    expect(s.key).toBe("scenario:yoga-studio");
    expect(s.model.appName).toBeTruthy();
  });

  it("falls back to the homepage examples when no scenario matches", () => {
    const s = sketchFor("Let customers buy plants and get care tips");
    expect(s.key).toBe("example:plant-shop");
    expect(s.model.appName).toBeTruthy();
  });

  it("uses the homepage example when nothing matches at all", () => {
    const s = sketchFor("zzz qqq");
    expect(s.key).toBe(`scenario:${HOME_SCENARIO.id}`);
  });

  it("matches every example's own idea to that example, or to the demo scenario of the same kind", () => {
    for (const e of SHOWCASE) {
      expect([
        `example:${e.id}`,
        `scenario:${e.id}`,
        `scenario:${e.id.replace("-visits", "-appointments")}`,
      ]).toContain(sketchFor(e.idea).key);
    }
  });

  it("reveals more of the sketch as the idea grows", () => {
    const short = sketchFor("yoga");
    const long = sketchFor("Let members of our yoga studio book classes and buy class passes online");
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
