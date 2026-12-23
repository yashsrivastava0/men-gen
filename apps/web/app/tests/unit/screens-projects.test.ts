import { describe, expect, it } from "vitest";
import { ART_KEYS } from "~/components/phone/PreviewArt";
import {
  cardPreview,
  STAGE_TONE,
  sortByUpdated,
  timeAgo,
  waitsForApproval,
} from "~/components/projects/format";
import { SCENARIOS } from "~/demo";
import { STAGE_LABEL, STAGES } from "~/demo/projects";

const NOW = new Date("2026-12-23T12:00:00Z");
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000).toISOString();

describe("timeAgo", () => {
  it("says it in plain words", () => {
    expect(timeAgo(ago(5), NOW)).toBe("just now");
    expect(timeAgo(ago(60), NOW)).toBe("1 minute ago");
    expect(timeAgo(ago(120), NOW)).toBe("2 minutes ago");
    expect(timeAgo(ago(59 * 60), NOW)).toBe("59 minutes ago");
    expect(timeAgo(ago(3600), NOW)).toBe("1 hour ago");
    expect(timeAgo(ago(5 * 3600), NOW)).toBe("5 hours ago");
    expect(timeAgo(ago(30 * 3600), NOW)).toBe("yesterday");
    expect(timeAgo(ago(3 * 86400), NOW)).toBe("3 days ago");
    expect(timeAgo(ago(15 * 86400), NOW)).toBe("2 weeks ago");
    expect(timeAgo(ago(60 * 86400), NOW)).toBe("24 Oct 2026");
  });

  it("treats a time in the future as now, and nonsense as nothing", () => {
    expect(timeAgo(ago(-300), NOW)).toBe("just now");
    expect(timeAgo("not a date", NOW)).toBe("");
  });
});

describe("stages", () => {
  it("every stage has a label and a colour token", () => {
    for (const stage of STAGES) {
      expect(STAGE_LABEL[stage]).toBeTruthy();
      expect(STAGE_TONE[stage]).toMatch(/^var\(--color-/);
    }
  });

  it("waits for approval only at an unapproved gate", () => {
    const v = { version: 1, hash: "abc1234", at: NOW.toISOString() };
    expect(waitsForApproval({ stage: "brief" })).toBe(true);
    expect(waitsForApproval({ stage: "brief", briefApproval: v })).toBe(false);
    expect(waitsForApproval({ stage: "plan" })).toBe(true);
    expect(waitsForApproval({ stage: "plan", planApproval: v })).toBe(false);
    expect(waitsForApproval({ stage: "interview" })).toBe(false);
    expect(waitsForApproval({ stage: "research" })).toBe(false);
  });
});

describe("cardPreview", () => {
  const scenario = SCENARIOS[0];
  if (!scenario) throw new Error("no scenario");
  const [q1, q2] = scenario.questions;

  it("shows the main screen once the questions are done", () => {
    for (const stage of ["brief", "research", "plan", "handoff"] as const) {
      expect(cardPreview({ stage, answers: {} }, scenario)).toEqual({ screenId: scenario.heroScreen });
    }
  });

  it("draws the app only as far as the answers go", () => {
    expect(cardPreview({ stage: "interview", answers: {} }, scenario)).toEqual({
      screenId: q1?.screen ?? scenario.heroScreen,
      reveal: 1,
    });
    if (!q1 || !q2) return;
    expect(
      cardPreview(
        { stage: "interview", answers: { [q1.id]: { picks: ["x"] }, [q2.id]: { youDecide: true } } },
        scenario,
      ),
    ).toEqual({ screenId: q2.screen ?? scenario.heroScreen, reveal: q2.reveal });
  });

  it("every screen a card can show exists in the scenario", () => {
    for (const s of SCENARIOS) {
      const ids = new Set(s.preview.screens.map((x) => x.id));
      expect(ids.has(s.heroScreen)).toBe(true);
      for (const q of s.questions) if (q.screen) expect(ids.has(q.screen)).toBe(true);
    }
  });
});

describe("sortByUpdated", () => {
  it("puts the newest first", () => {
    const list = [
      { id: "a", updatedAt: ago(300) },
      { id: "b", updatedAt: ago(10) },
      { id: "c", updatedAt: ago(86400) },
    ];
    expect(sortByUpdated(list).map((p) => p.id)).toEqual(["b", "a", "c"]);
  });
});

describe("phone illustrations", () => {
  it("every art key the scenarios use has a drawing", () => {
    const known = new Set<string>(ART_KEYS());
    for (const s of SCENARIOS) {
      for (const screen of s.preview.screens) {
        for (const block of screen.blocks) {
          if ("art" in block && block.art) expect(known.has(block.art)).toBe(true);
        }
      }
    }
  });
});
