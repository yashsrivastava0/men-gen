import { describe, expect, it } from "vitest";
import { emptyState } from "~/session/reducer";
import { awayText, sinceLine } from "~/session/since";
import { stepFor } from "~/session/steps";
import type { StudioEvent } from "~/session/types";

describe("stepFor", () => {
  const atResearch = { ...emptyState(), step: "research" as const };

  it("opens a step the project has reached", () => {
    expect(stepFor(atResearch, "brief")).toBe("brief");
    expect(stepFor(atResearch, "research")).toBe("research");
  });

  it("goes to where the project is for a later step, no step, or nonsense", () => {
    expect(stepFor(atResearch, "build")).toBe("research");
    expect(stepFor(atResearch, null)).toBe("research");
    expect(stepFor(atResearch, "constructor")).toBe("research");
  });

  it("still knows the old names", () => {
    expect(stepFor(atResearch, "interview")).toBe("questions");
    expect(stepFor({ ...emptyState(), step: "build" }, "handoff")).toBe("build");
  });
});

describe("since you left", () => {
  const event = (body: object) => ({ seq: 1, at: 0, ...body }) as unknown as StudioEvent;

  it("tells the big moments and leaves out the small ones", () => {
    expect(sinceLine(event({ type: "brief.ready" }))).toBe("Your Brief is written");
    expect(sinceLine(event({ type: "research.finished", result: { changes: [{}, {}] } }))).toContain(
      "2 suggestions",
    );
    expect(sinceLine(event({ type: "file.delta", path: "a", text: "b" }))).toBeNull();
  });

  it("says how long it was", () => {
    expect(awayText(5000)).toBe("1 minute");
    expect(awayText(50 * 60_000)).toBe("50 minutes");
    expect(awayText(5 * 3_600_000)).toBe("5 hours");
    expect(awayText(72 * 3_600_000)).toBe("3 days");
  });
});
