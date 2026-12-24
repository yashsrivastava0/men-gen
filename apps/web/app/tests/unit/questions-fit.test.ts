import { describe, expect, it, vi } from "vitest";
import { chooseDensity, type Density, firstWhole } from "~/components/questions/fit";

const heights: Record<Density, number> = { roomy: 460, snug: 390, tight: 360, dense: 330 };
const needs = { least: 44, nice: 200, must: 0 };

describe("how closely the answers are set", () => {
  it("is generous when everything has room", () => {
    expect(chooseDensity(900, needs, (d) => heights[d])).toEqual({ density: "roomy", most: 856 });
  });
  it("moves the answers together so the newest words stay whole", () => {
    expect(chooseDensity(600, needs, (d) => heights[d]).density).toBe("snug");
  });
  it("does not take words away from the answers for that", () => {
    // dense would leave 200 for the conversation; roomy with one line above it is better
    expect(chooseDensity(530, needs, (d) => heights[d]).density).toBe("roomy");
  });
  it("shortens the explanations only when the answers would not fit otherwise", () => {
    expect(chooseDensity(380, needs, (d) => heights[d])).toEqual({ density: "dense", most: 336 });
    expect(chooseDensity(300, needs, (d) => heights[d])).toEqual({ density: "dense", most: 256 });
  });
  it("gives a reply its room, whatever the answers need", () => {
    const { most } = chooseDensity(520, { ...needs, must: 130 }, (d) => heights[d]);
    expect(most).toBe(390);
  });
  it("only moves closer together while someone writes, never apart again", () => {
    expect(chooseDensity(900, needs, (d) => heights[d], "snug").density).toBe("snug");
    expect(chooseDensity(410, needs, (d) => heights[d], "snug").density).toBe("tight");
    expect(chooseDensity(900, needs, (d) => heights[d], "dense").density).toBe("dense");
  });
  it("scrolls instead of shortening the words where that is easier", () => {
    expect(chooseDensity(300, needs, (d) => heights[d], "roomy", "tight")).toEqual({
      density: "tight",
      most: 256,
    });
  });
  it("measures no more than it has to", () => {
    const measure = vi.fn((d: Density) => heights[d]);
    chooseDensity(900, needs, measure);
    expect(measure).toHaveBeenCalledTimes(1);
    measure.mockClear();
    chooseDensity(300, needs, measure);
    expect(measure).toHaveBeenCalledTimes(4);
  });
});

describe("what stands whole above the question", () => {
  const set = { gap: 10, line: 30 };
  it("is everything when there is room", () => {
    expect(firstWhole([100, 50, 80], 250, set)).toBe(0);
    expect(firstWhole([], 100, set)).toBe(0);
  });
  it("is the newest, and one line for the rest", () => {
    // 30 + 10 + 80 = 120, with the one before 180
    expect(firstWhole([100, 50, 80], 190, set)).toBe(1);
    expect(firstWhole([100, 50, 80], 179, set)).toBe(2);
    expect(firstWhole([100, 50, 80], 120, set)).toBe(2);
  });
  it("is only the line when not even the newest fits", () => {
    expect(firstWhole([100, 50, 80], 119, set)).toBe(3);
    expect(firstWhole([200], 90, set)).toBe(1);
  });
  it("folds no more than it has to", () => {
    // all three need 250; without the first it is 180, with the line that says what is missing
    expect(firstWhole([100, 50, 80], 249, set)).toBe(1);
  });
});
