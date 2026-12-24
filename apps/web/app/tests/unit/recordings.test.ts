import { describe, expect, it } from "vitest";
import { ART_KEYS } from "~/components/phone/PreviewArt";
import type { PreviewScreen } from "~/components/phone/types";
import { CARDS, closest, fitScore, HOME_CARD, loadRecording } from "~/demo/recordings";
import { cardsOf, isAnswered } from "~/session/answers";
import { drawScreen } from "~/session/model";
import { SCREEN_PATTERNS } from "~/session/types";
import { SIZES } from "~/session/wording";

/** What stands at the top of a drawn screen: the title, and the small line over it. */
function headOf({ blocks }: PreviewScreen): [title: string, over: string] {
  const bar = blocks.find((b) => b.kind === "appbar");
  const hero = blocks.find((b) => b.kind === "hero");
  const [title, over] = bar ? [bar.title, bar.subtitle] : [hero?.title, hero?.eyebrow];
  return [(title ?? "").toLowerCase(), (over ?? "").toLowerCase()];
}

/** Every id a recording points to must exist, so no screen ever shows a hole. */
describe.each(CARDS.map((c) => c.slug))("the recorded example %s", (slug) => {
  const load = () => loadRecording(slug);

  it("says what it is and where it comes from", async () => {
    const r = await load();
    expect(r.title.trim()).not.toBe("");
    expect(r.origin.note.trim()).not.toBe("");
    expect(Object.keys(SIZES)).toContain(r.size);
    expect(r.keywords.length).toBeGreaterThan(5);
    expect(r.counts.screens).toBe(r.plan.screens.filter((s) => s.release === "first").length);
    expect(r.counts.areas).toBe(r.plan.areas.length);
    expect(r.counts.roles).toBe(r.plan.roles.length);
  });

  it("draws its screens with art and icons that exist", async () => {
    const r = await load();
    const screens = r.drawing.preview.screens;
    expect(screens.some((s) => s.id === r.drawing.heroScreen)).toBe(true);
    const art = new Set<string>(ART_KEYS());
    for (const b of screens.flatMap((s) => s.blocks)) {
      if ("art" in b && b.art) expect(art).toContain(b.art);
      if (b.kind === "tabs") expect(b.items.length).toBeLessThanOrEqual(5);
    }
  });

  it("says on every drawing which screen it is, in the words of the plan", async () => {
    const { plan, brief, drawing } = await load();
    for (const screen of [...plan.screens, ...brief.screens]) {
      const drawn = drawScreen(drawing.preview, screen);
      const [title, over] = headOf(drawn);
      const name = screen.name.toLowerCase();
      const said = screen.previewId
        ? title.includes(name) || over.startsWith(name)
        : name.startsWith(title.replace(/…$/, "")); // a sketch cuts a long name off
      expect(said, `"${screen.name}" is drawn as "${over}" / "${title}"`).toBe(true);
    }
    const names = plan.screens.map((s) => s.name);
    const shown = new Set(plan.screens.map((s) => s.previewId));
    for (const d of drawing.preview.screens) if (shown.has(d.id)) expect(names).toContain(d.name);
  });

  it("asks short, answerable questions and knows the example's answers", async () => {
    const r = await load();
    const cards = r.interview.batches.flatMap(cardsOf);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    for (const c of cards) {
      expect(c.question.split(/\s+/).length, c.question).toBeLessThanOrEqual(26);
      const answer = r.interview.answers[c.id];
      expect(isAnswered(answer), `answer to ${c.id}`).toBe(true);
      if (answer?.kind === "picks") {
        for (const id of answer.ids) expect(c.options.map((o) => o.id)).toContain(id);
      }
      if (c.type === "choose_one") expect(c.options.length).toBeGreaterThanOrEqual(2);
      if (c.type === "pick_many" || c.type === "rank") expect(c.options.length).toBeGreaterThanOrEqual(3);
      if (c.type === "open") expect(c.options).toEqual([]);
      for (const o of c.options) expect(o.label.split(/\s+/).length, o.label).toBeLessThanOrEqual(9);
    }
    for (const id of Object.keys(r.interview.answers)) expect(cards.map((c) => c.id)).toContain(id);
    const screens = new Map(r.drawing.preview.screens.map((s) => [s.id, s.blocks.length]));
    for (const [id, sketch] of Object.entries(r.interview.sketches)) {
      expect(cards.map((c) => c.id)).toContain(id);
      expect(sketch.reveal).toBeLessThanOrEqual(screens.get(sketch.screenId) ?? 0);
      if (sketch.touched !== undefined) expect(sketch.touched).toBeLessThan(sketch.reveal);
    }
    for (const row of r.interview.soFar) {
      if (row.after !== "idea") expect(cards.map((c) => c.id)).toContain(row.after);
    }
    for (const o of r.interview.open) expect(cards.map((c) => c.id)).toContain(o.until);
  });

  it("has a Brief whose lines point to real questions", async () => {
    const r = await load();
    const cards = new Set(r.interview.batches.flatMap(cardsOf).map((c) => c.id));
    const rows = r.brief.sections.flatMap((s) => s.rows);
    expect(new Set(rows.map((x) => x.id)).size).toBe(rows.length);
    expect(new Set(r.brief.sections.map((s) => s.id)).size).toBe(r.brief.sections.length);
    for (const row of rows) {
      if (row.cardId) expect(cards).toContain(row.cardId);
      expect(JSON.stringify(row.value), row.id).not.toBe('""');
      // no codes of ours in front of people ("phone_otp", "rule_unmet")
      expect(JSON.stringify(row.value), row.id).not.toMatch(/\b[a-z]+_[a-z]+\b/);
    }
    expect(new Set(r.brief.assumptions.map((a) => a.id)).size).toBe(r.brief.assumptions.length);
    for (const a of r.brief.assumptions) expect(`${a.text} ${a.why}`).not.toMatch(/\b[a-z]+_[a-z]+\b/);
  });

  it("has research whose facts belong to its topics", async () => {
    const r = await load();
    const topics = new Set(r.research.topics.map((t) => t.id));
    const facts = new Set(r.research.facts.map((f) => f.id));
    expect(topics.size).toBe(r.research.topics.length);
    expect(facts.size).toBe(r.research.facts.length);
    for (const f of r.research.facts) {
      expect(topics).toContain(f.topicId);
      expect(f.state).not.toBe("checking");
      if (f.url) expect(f.url).toMatch(/^https:\/\//);
    }
    for (const a of r.research.activities) if (a.topicId) expect(topics).toContain(a.topicId);
    for (const c of r.research.result.changes) for (const id of c.factIds) expect(facts).toContain(id);
  });

  it("has a plan whose screens, areas, roles and journeys fit together", async () => {
    const { plan, brief, drawing } = await load();
    const apps = new Set(plan.apps.map((a) => a.id));
    const roles = new Set(plan.roles.map((x) => x.id));
    const areas = new Set(plan.areas.map((a) => a.id));
    const screens = new Set(plan.screens.map((s) => s.id));
    expect(screens.size).toBe(plan.screens.length);
    for (const a of plan.areas) {
      expect(apps).toContain(a.appId);
      for (const id of a.roleIds) expect(roles).toContain(id);
      expect(
        plan.screens.some((s) => s.areaId === a.id),
        a.name,
      ).toBe(true);
    }
    for (const s of plan.screens) {
      expect(areas).toContain(s.areaId);
      expect(SCREEN_PATTERNS).toContain(s.pattern);
      for (const id of s.roleIds) expect(roles).toContain(id);
    }
    const drawn = new Set(drawing.preview.screens.map((s) => s.id));
    for (const s of [...plan.screens, ...brief.screens]) {
      if (s.previewId) expect(drawn, s.name).toContain(s.previewId);
    }
    expect(plan.journeys.length).toBeGreaterThan(0);
    for (const j of plan.journeys) {
      expect(j.steps.length).toBeGreaterThan(1);
      for (const step of j.steps) if (step.screenId) expect(screens).toContain(step.screenId);
      expect(
        j.steps.some((x) => x.screenId),
        j.name,
      ).toBe(true);
    }
    for (const row of plan.access) {
      expect(areas).toContain(row.areaId);
      expect(row.levels).toHaveLength(plan.roles.length);
    }
  });

  it("builds files that belong to its tasks", async () => {
    const { build, drawing } = await load();
    if (!build) return;
    const tasks = new Map(build.tasks.map((t) => [t.id, t.engine]));
    expect(new Set(build.files.map((f) => f.path)).size).toBe(build.files.length);
    for (const f of build.files) {
      expect(tasks.get(f.taskId), f.path).toBe(f.engine);
      expect(f.text.length, f.path).toBeGreaterThan(0);
    }
    const blocks = new Map(drawing.preview.screens.map((s) => [s.id, s.blocks]));
    for (const l of build.links) {
      const block = blocks.get(l.from)?.[l.block];
      expect(block, `${l.from} ${l.block}`).toBeDefined();
      expect(blocks.has(l.to), l.to).toBe(true);
      if (l.item !== undefined && block && "items" in block) expect(l.item).toBeLessThan(block.items.length);
    }
    for (const [task, screen] of Object.entries(build.ready)) {
      expect(tasks.has(task)).toBe(true);
      expect(drawing.preview.screens.map((s) => s.id)).toContain(screen);
    }
  });
});

describe("finding the closest example", () => {
  it("every example is the closest to its own idea", () => {
    for (const c of CARDS) expect(closest(c.idea)?.slug, c.idea).toBe(c.slug);
  });
  it("matches whole words, singular and plural, and says when nothing fits", () => {
    expect(closest("An app for my restaurants")?.slug).toBe("table-ordering");
    expect(closest("A quiz about the planets")).toBeUndefined();
    expect(fitScore(HOME_CARD, "a classical disorder")).toBe(0);
  });
});
