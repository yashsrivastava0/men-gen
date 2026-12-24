import { beforeEach, describe, expect, it } from "vitest";
import { clearPhaseOverride, isPhase, phaseFromUrl } from "~/lib/phase";

// Unit tests run in Node: a small in-memory session storage stands in for the browser's.
const kept = new Map<string, string>();
Object.defineProperty(globalThis, "sessionStorage", {
  configurable: true,
  value: {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
    clear: () => kept.clear(),
  },
});

describe("isPhase", () => {
  it("accepts only day and night, the two lights of the meadow", () => {
    expect(isPhase("day")).toBe(true);
    expect(isPhase("night")).toBe(true);
    expect(isPhase("dawn")).toBe(false);
    expect(isPhase("golden")).toBe(false);
    expect(isPhase(null)).toBe(false);
  });
});

describe("phaseFromUrl", () => {
  beforeEach(() => sessionStorage.clear());

  it("reads ?tod= and keeps it for the tab's session", () => {
    expect(phaseFromUrl("?tod=night")).toBe("night");
    expect(phaseFromUrl("")).toBe("night");
  });

  it("ignores lights that no longer exist", () => {
    expect(phaseFromUrl("?tod=golden")).toBeNull();
  });

  it("lets the visitor's own choice take over again", () => {
    phaseFromUrl("?tod=night");
    clearPhaseOverride();
    expect(phaseFromUrl("")).toBeNull();
  });
});
