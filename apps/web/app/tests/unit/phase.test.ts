import { describe, expect, it } from "vitest";
import { isPhase, phaseAt, resolvePhase } from "~/lib/phase";

const at = (h: number, m = 0) => new Date(2026, 11, 23, h, m);

describe("phaseAt", () => {
  it("follows the clock", () => {
    expect(phaseAt(at(4, 59))).toBe("night");
    expect(phaseAt(at(5))).toBe("dawn");
    expect(phaseAt(at(7, 59))).toBe("dawn");
    expect(phaseAt(at(8))).toBe("day");
    expect(phaseAt(at(16, 59))).toBe("day");
    expect(phaseAt(at(17))).toBe("golden");
    expect(phaseAt(at(19, 29))).toBe("golden");
    expect(phaseAt(at(19, 30))).toBe("night");
    expect(phaseAt(at(23, 59))).toBe("night");
  });
});

describe("resolvePhase", () => {
  it("uses the clock only in auto mode", () => {
    expect(resolvePhase("auto", at(12))).toBe("day");
    expect(resolvePhase("night", at(12))).toBe("night");
    expect(resolvePhase("golden", at(2))).toBe("golden");
  });
});

describe("isPhase", () => {
  it("accepts only the four lights", () => {
    expect(isPhase("dawn")).toBe(true);
    expect(isPhase("noon")).toBe(false);
    expect(isPhase(null)).toBe(false);
  });
});
