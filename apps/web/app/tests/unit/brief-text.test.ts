import { describe, expect, it } from "vitest";
import { fileName } from "~/lib/download";
import { briefText } from "~/session/briefText";
import type { BriefDoc } from "~/session/types";

const brief: BriefDoc = {
  version: 3,
  hash: "abc123",
  title: "Sunrise *Yoga*",
  oneLine: "Members book classes.",
  sections: [
    {
      id: "idea",
      title: "The idea",
      rows: [
        {
          id: "r1",
          label: "Where it starts",
          value: "One studio",
          source: "you",
          quote: "just one # studio\nfor now",
          note: "A second may come later.",
          editable: true,
        },
        {
          id: "r2",
          label: "People",
          value: ["Members", "Staff"],
          source: "typical",
          tag: "First version",
          editable: true,
        },
      ],
    },
  ],
  assumptions: [
    { id: "a1", text: "Sign in by phone", why: "It is usual.", effect: "We need email.", important: true },
    { id: "a2", text: "One app", why: "Simple.", important: true, decision: "change", value: "Two apps" },
    { id: "a3", text: "Calm", why: "Usual.", important: false, decision: "keep" },
  ],
  open: [],
  lookup: [{ id: "l1", text: "How studios sell packs" }],
  screens: [
    { id: "s1", name: "Timetable", purpose: "Shows <b>classes</b>.", pattern: "list", areaId: "classes" },
    { id: "s2", name: "Code", purpose: "Signs in.", pattern: "form", areaId: "area-01" },
  ],
  counts: { screens: 2, areas: 2, roles: 1, journeys: 1 },
  blockers: [],
};

describe("the Brief as a file", () => {
  const text = briefText(brief);

  it("has every line with its source, and the person's own words", () => {
    expect(text).toContain("## The idea");
    expect(text).toContain("- **Where it starts:** One studio");
    expect(text).toContain("_A second may come later._");
    expect(text).toContain("_You said: “just one \\# studio for now”_");
    expect(text).toContain("- **People:** \\[First version\\]".replaceAll("\\[", "[").replaceAll("\\]", "]"));
    expect(text).toContain("  - Members\n  - Staff");
    expect(text).toContain("_Usual choice._");
  });

  it("says what was assumed and what became of it", () => {
    expect(text).toContain("- **Sign in by phone**");
    expect(text).toContain("If not: We need email.");
    expect(text).toContain("_Not checked; it stays as it is._");
    expect(text).toContain("- **Two apps**");
    expect(text).toContain("Instead of: One app");
    expect(text).toContain("_Kept._");
  });

  it("closes with what comes next and the screens, and leaves out empty parts", () => {
    expect(text).toContain("## What we look up next\n\n- How studios sell packs");
    expect(text).toContain("### Classes");
    expect(text).not.toContain("area-01");
    expect(text).not.toContain("Still open");
    expect(text).toContain("2 screens, 2 areas, 1 kind of user, 1 journey.");
    expect(text.endsWith("Fingerprint of this version: `abc123`\n")).toBe(true);
  });

  it("says who approved it, or that nobody has", () => {
    expect(text).toContain("Version 3, not approved yet.");
    const approval = { gate: "brief", version: 3, hash: "abc123", at: 0, by: "Asha" } as const;
    expect(briefText(brief, { approval })).toContain("Version 3, approved by Asha on");
  });

  it("lets nothing people wrote turn into Markdown or HTML", () => {
    expect(text).toContain("# Sunrise \\*Yoga\\*");
    expect(text).toContain("Shows \\<b\\>classes\\</b\\>.");
  });
});

describe("the name of the file", () => {
  it("is made of the title's letters, in any script", () => {
    expect(fileName("Sunrise Yoga")).toBe("sunrise-yoga");
    expect(fileName("  Café / Bar: 24h  ")).toBe("café-bar-24h");
    expect(fileName("योग स्टूडियो")).toBe("योग-स्टूडियो");
    expect(fileName("///")).toBe("app");
    expect(fileName(`${"long ".repeat(30)}`).length).toBeLessThanOrEqual(60);
  });
});
