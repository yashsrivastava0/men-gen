import { describe, expect, it } from "vitest";
import { isReferenceManifest, type ReferenceManifest, referenceImageFor } from "~/scene/reference";
import {
  dataUrisIn,
  horizonFromRows,
  isBackgroundCandidate,
  phaseFromName,
  pickBackgrounds,
} from "../../scripts/reference-lib.mjs";

describe("phaseFromName", () => {
  it("reads the light from the file or folder name", () => {
    expect(phaseFromName("02 Meadow Breeze/meadow-night.png")).toBe("night");
    expect(phaseFromName("hero-sunrise.jpg")).toBe("dawn");
    expect(phaseFromName("Golden hour/meadow.png")).toBe("golden");
    expect(phaseFromName("02 Meadow Breeze/Mobigen-Breeze.html#image-1")).toBe("day");
  });
});

describe("pickBackgrounds", () => {
  const img = (path: string, width: number, height: number) => ({ path, width, height });

  it("keeps wide landscapes only", () => {
    expect(isBackgroundCandidate(img("a.png", 1672, 941))).toBe(true);
    expect(isBackgroundCandidate(img("food.png", 900, 900))).toBe(false);
    expect(isBackgroundCandidate(img("small.png", 800, 450))).toBe(false);
  });

  it("prefers the meadow prototype, then the larger picture, one per light", () => {
    const picked = pickBackgrounds([
      img("other/landscape.png", 2400, 1300),
      img("02 Meadow Breeze/Mobigen-Breeze.html#image-1", 1672, 941),
      img("02 Meadow Breeze/meadow-night.png", 1672, 941),
      img("food.png", 1000, 1000),
    ]);
    expect(picked.day?.path).toBe("02 Meadow Breeze/Mobigen-Breeze.html#image-1");
    expect(picked.night?.path).toBe("02 Meadow Breeze/meadow-night.png");
    expect(picked.golden).toBeUndefined();
  });

  it("always has a day picture when there is any candidate", () => {
    const picked = pickBackgrounds([img("night-meadow.png", 1600, 900)]);
    expect(picked.day?.path).toBe("night-meadow.png");
  });
});

describe("horizonFromRows", () => {
  it("finds where blue sky turns into green meadow", () => {
    const sky = { r: 120, g: 170, b: 230 };
    const grass = { r: 80, g: 150, b: 60 };
    const rows = [...Array(60).fill(sky), ...Array(40).fill(grass)];
    expect(horizonFromRows(rows)).toBeCloseTo(0.6, 2);
  });

  it("falls back to 0.6 when nothing is clearly green", () => {
    expect(horizonFromRows(Array(100).fill({ r: 100, g: 100, b: 140 }))).toBe(0.6);
  });
});

describe("dataUrisIn", () => {
  it("finds pictures embedded in a prototype's HTML", () => {
    const html = `<img src="data:image/png;base64,iVBORw0KGgo="><div style="background:url(data:image/jpeg;base64,/9j/4AAQ=)">`;
    expect(dataUrisIn(html)).toEqual([
      { mime: "image/png", base64: "iVBORw0KGgo=" },
      { mime: "image/jpeg", base64: "/9j/4AAQ=" },
    ]);
  });
});

describe("reference manifest", () => {
  const manifest: ReferenceManifest = {
    version: 1,
    source: "data/design-references",
    importedAt: "2026-12-23T00:00:00Z",
    width: 1672,
    height: 941,
    horizon: 0.58,
    images: {
      day: [
        { w: 960, src: "/reference/meadow-day-960.webp" },
        { w: 1672, src: "/reference/meadow-day-1672.webp" },
      ],
      night: [{ w: 1672, src: "/reference/meadow-night-1672.webp" }],
    },
    extras: [],
  };

  it("accepts a valid manifest and rejects junk", () => {
    expect(isReferenceManifest(manifest)).toBe(true);
    expect(isReferenceManifest({ version: 1 })).toBe(false);
    expect(isReferenceManifest("<!doctype html>")).toBe(false);
  });

  it("picks the smallest file wide enough, and that light's picture when there is one", () => {
    expect(referenceImageFor(manifest, "day", 800)).toBe("/reference/meadow-day-960.webp");
    expect(referenceImageFor(manifest, "day", 1440)).toBe("/reference/meadow-day-1672.webp");
    expect(referenceImageFor(manifest, "day", 3000)).toBe("/reference/meadow-day-1672.webp");
    expect(referenceImageFor(manifest, "night", 800)).toBe("/reference/meadow-night-1672.webp");
    expect(referenceImageFor(manifest, "golden", 800)).toBe("/reference/meadow-day-960.webp");
  });
});
