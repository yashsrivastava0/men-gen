import { describe, expect, it } from "vitest";
import { SHOWCASE } from "~/components/home/showcase";
import type { ArtKey, IconKey, PreviewBlock } from "~/components/phone/types";

// showcase.json is cast to its type, so the type checker cannot see typos in it: these lists
// mirror components/phone/types.ts (a missing entry here fails the test, not the page).
const KINDS: readonly PreviewBlock["kind"][] = [
  "appbar",
  "hero",
  "chips",
  "section",
  "item",
  "stat",
  "row",
  "progress",
  "notice",
  "button",
  "tabs",
];
const ARTS: readonly ArtKey[] = [
  "dish-pasta",
  "dish-salad",
  "dish-bowl",
  "dish-dessert",
  "drink",
  "yoga",
  "class",
  "pass",
  "hardhat",
  "checklist",
  "hazard",
  "map",
  "person",
  "calendar",
  "receipt",
  "plant",
];
const ICONS: readonly IconKey[] = [
  "home",
  "menu",
  "bag",
  "receipt",
  "user",
  "calendar",
  "search",
  "bell",
  "check",
  "chart",
  "map",
  "chat",
  "settings",
];

describe("homepage examples (showcase.json)", () => {
  it("has a few examples with unique ids", () => {
    expect(SHOWCASE.length).toBeGreaterThanOrEqual(4);
    expect(new Set(SHOWCASE.map((e) => e.id)).size).toBe(SHOWCASE.length);
  });

  it.each(SHOWCASE.map((e) => [e.id, e] as const))("%s is complete", (_id, e) => {
    expect(e.kind.trim()).not.toBe("");
    expect(e.title.trim()).not.toBe("");
    expect(e.chip.length).toBeLessThanOrEqual(18);
    expect(e.idea.length).toBeGreaterThan(10);
    expect(e.idea.length).toBeLessThanOrEqual(80);
    expect(e.keywords.length).toBeGreaterThan(3);
    for (const k of e.keywords) expect(k).toBe(k.toLowerCase());
    expect(e.preview.accent).toMatch(/^#[0-9a-f]{6}$/i);
    expect(e.preview.screens.length).toBeGreaterThan(0);
  });

  it.each(SHOWCASE.map((e) => [e.id, e] as const))("%s uses only known blocks, art and icons", (_id, e) => {
    for (const screen of e.preview.screens) {
      expect(screen.blocks[0]?.kind).toBe("appbar");
      screen.blocks.forEach((b, i) => {
        expect(KINDS).toContain(b.kind);
        if ((b.kind === "hero" || b.kind === "item") && b.art) expect(ARTS).toContain(b.art);
        if (b.kind === "tabs") {
          expect(i).toBe(screen.blocks.length - 1);
          for (const t of b.items) expect(ICONS).toContain(t.icon);
          expect(b.active).toBeGreaterThanOrEqual(0);
          expect(b.active).toBeLessThan(b.items.length);
        }
        if (b.kind === "progress") expect(b.value).toBeGreaterThanOrEqual(0);
        if (b.kind === "progress") expect(b.value).toBeLessThanOrEqual(1);
      });
    }
  });

  it("gives the composing chips distinct labels", () => {
    const chips = SHOWCASE.slice(0, 4).map((e) => e.chip);
    expect(new Set(chips).size).toBe(chips.length);
  });
});
