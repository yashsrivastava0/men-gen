import { describe, expect, it } from "vitest";
import { SCENARIOS } from "~/demo";
import { groupQuestions } from "~/demo/workspace";

// The keys PreviewArt and the phone's tab bar can draw (components/phone/types.ts).
const ART = new Set([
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
]);
const ICONS = new Set([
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
]);
const BLOCKS = new Set([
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
]);

const unique = (values: string[]) => new Set(values).size === values.length;

describe("scenarios", () => {
  it("has at least four, table ordering first, with unique ids", () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(4);
    expect(SCENARIOS[0]?.id).toBe("table-ordering");
    expect(unique(SCENARIOS.map((s) => s.id))).toBe(true);
  });

  for (const s of SCENARIOS) {
    describe(s.id, () => {
      const screens = new Map(s.preview.screens.map((sc) => [sc.id, sc]));
      const questionIds = s.questions.map((q) => q.id);

      it("has the basics", () => {
        expect(s.title.length).toBeGreaterThan(0);
        expect(s.idea.length).toBeGreaterThan(10);
        expect(s.keywords.length).toBeGreaterThanOrEqual(5);
        expect(s.preview.appName.length).toBeGreaterThan(0);
        expect(s.preview.accent).toMatch(/^#[0-9a-f]{6}$/i);
        expect(screens.has(s.heroScreen)).toBe(true);
      });

      it("draws every preview screen with known blocks, art and icons", () => {
        expect(unique(s.preview.screens.map((sc) => sc.id))).toBe(true);
        for (const sc of s.preview.screens) {
          expect(sc.blocks.length).toBeGreaterThan(0);
          expect(sc.blocks[0]?.kind).toBe("appbar");
          for (const b of sc.blocks) {
            expect(BLOCKS.has(b.kind), `${sc.id}: ${b.kind}`).toBe(true);
            if ("art" in b && b.art) expect(ART.has(b.art), `${sc.id}: ${b.art}`).toBe(true);
            if (b.kind === "tabs") {
              for (const t of b.items) expect(ICONS.has(t.icon), `${sc.id}: ${t.icon}`).toBe(true);
              expect(b.active).toBeLessThan(b.items.length);
              expect(sc.blocks.at(-1)).toBe(b);
            }
            if (b.kind === "progress") expect(b.value).toBeGreaterThanOrEqual(0);
            if (b.kind === "progress") expect(b.value).toBeLessThanOrEqual(1);
          }
        }
      });

      it("asks 5 to 7 questions with unique ids, grouped together", () => {
        expect(s.questions.length).toBeGreaterThanOrEqual(5);
        expect(s.questions.length).toBeLessThanOrEqual(7);
        expect(unique(questionIds)).toBe(true);
        // a group's questions sit next to each other (one card per group)
        const titles = groupQuestions(s).map((g) => g.title);
        expect(unique(titles)).toBe(true);
        expect(groupQuestions(s).length).toBeGreaterThanOrEqual(3);
      });

      it("points every question at a real screen, within its block count", () => {
        for (const q of s.questions) {
          expect(q.screen, q.id).toBeDefined();
          const sc = screens.get(q.screen ?? "");
          expect(sc, `${q.id} -> ${q.screen}`).toBeDefined();
          expect(q.reveal, q.id).toBeGreaterThanOrEqual(1);
          expect(q.reveal, q.id).toBeLessThanOrEqual(sc?.blocks.length ?? 0);
        }
      });

      it("gives every question options with unique ids and a recommendation", () => {
        for (const q of s.questions) {
          expect(q.prompt.length).toBeGreaterThan(5);
          expect(q.why.length).toBeGreaterThan(5);
          expect(q.options.length).toBeGreaterThanOrEqual(3);
          expect(unique(q.options.map((o) => o.id)), q.id).toBe(true);
          const rec = q.options.filter((o) => o.recommended).length;
          if (q.kind === "choose_one") expect(rec, q.id).toBe(1);
          else expect(rec, q.id).toBeGreaterThanOrEqual(1);
        }
      });

      it("writes a Brief whose rows point at real questions", () => {
        expect(unique(s.brief.map((b) => b.id))).toBe(true);
        for (const section of s.brief) {
          expect(section.rows.length).toBeGreaterThan(0);
          for (const row of section.rows) {
            if (row.from) expect(questionIds, `${section.id}.${row.label}`).toContain(row.from);
          }
        }
        expect(s.brief.flatMap((b) => b.rows).some((r) => r.assumed)).toBe(true);
      });

      it("plays research in time order, from a plan to done", () => {
        const at = s.research.map((e) => e.at);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        expect(s.research[0]?.kind).toBe("plan");
        expect(s.research[0]?.items?.length).toBeGreaterThan(0);
        expect(s.research.at(-1)?.kind).toBe("done");
        expect(s.research.filter((e) => e.kind === "finding").length).toBeGreaterThanOrEqual(2);
        expect(s.research.filter((e) => e.kind === "confirm").length).toBeGreaterThanOrEqual(1);
        for (const e of s.research) if (e.choices) expect(e.choices.length).toBe(2);
      });

      it("plans areas and screens with unique ids and real previews", () => {
        const areaIds = s.plan.areas.map((a) => a.id);
        const planScreens = s.plan.areas.flatMap((a) => a.screens);
        expect(unique(areaIds)).toBe(true);
        expect(unique(planScreens.map((p) => p.id))).toBe(true);
        expect(planScreens.filter((p) => p.preview).length).toBeGreaterThanOrEqual(2);
        for (const p of planScreens) {
          if (p.preview) expect(screens.has(p.preview), `${p.id} -> ${p.preview}`).toBe(true);
        }
        expect(s.plan.journeys.length).toBeGreaterThan(0);
        for (const j of s.plan.journeys) expect(j.steps.length).toBeGreaterThanOrEqual(3);
        expect(s.plan.data.length).toBeGreaterThan(0);
        expect(s.plan.buildOrder.length).toBeGreaterThan(0);
        // the summary's screen count matches the areas
        const said = s.plan.summary.match(/(\d+) screens/);
        if (said) expect(Number(said[1])).toBe(planScreens.length);
      });
    });
  }
});
