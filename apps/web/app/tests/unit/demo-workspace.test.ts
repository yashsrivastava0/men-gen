import { describe, expect, it } from "vitest";
import { SCENARIOS, scenarioById } from "~/demo";
import { type DemoProject, titleFromIdea } from "~/demo/projects";
import type { Scenario } from "~/demo/types";
import {
  ackAfterGroup,
  answeredGroups,
  answerText,
  briefDoc,
  checkpointOf,
  fillAnswers,
  groupQuestions,
  jumpPatch,
  planDoc,
  previewAfter,
  recommendedPicks,
  researchAt,
  STAGE_ORDER,
  shortHash,
  stableStringify,
} from "~/demo/workspace";

const table = scenarioById("table-ordering") as Scenario;

const project = (patch: Partial<DemoProject> = {}): DemoProject => ({
  id: "p-test",
  scenarioId: table.id,
  idea: table.idea,
  title: "Test",
  stage: "interview",
  answers: {},
  researchDone: false,
  createdAt: "2026-12-23T00:00:00.000Z",
  updatedAt: "2026-12-23T00:00:00.000Z",
  ...patch,
});

describe("stages", () => {
  it("keeps the five stages in order", () => {
    expect(STAGE_ORDER).toEqual(["interview", "brief", "research", "plan", "handoff"]);
  });
});

describe("questions and answers", () => {
  it("groups questions by theme, in order", () => {
    const groups = groupQuestions(table);
    expect(groups.map((g) => g.title)).toEqual(["Who uses it", "Ordering", "Paying", "Last question"]);
    expect(groups.flatMap((g) => g.questions).map((q) => q.id)).toEqual(table.questions.map((q) => q.id));
    expect(groups[1]?.start).toBe(2);
  });

  it("recommends one option for choose one and every recommended one for pick many", () => {
    const who = table.questions.find((q) => q.id === "who");
    const actions = table.questions.find((q) => q.id === "actions");
    expect(who && recommendedPicks(who)).toEqual(["guests"]);
    expect(actions && recommendedPicks(actions)).toEqual(["menu", "order"]);
  });

  it("says answers in plain words", () => {
    const actions = table.questions.find((q) => q.id === "actions");
    if (!actions) throw new Error("missing question");
    expect(answerText(actions, undefined)).toBe("Not answered yet");
    expect(answerText(actions, { picks: ["menu", "split"] })).toBe(
      "See the menu with pictures, Split the bill",
    );
    expect(answerText(actions, { picks: ["menu"], text: "Allergy notes" })).toBe(
      "See the menu with pictures, Allergy notes",
    );
    expect(answerText(actions, { youDecide: true })).toBe("See the menu with pictures, Order dishes");
    expect(answerText(actions, { text: "Only drinks" })).toBe("Only drinks");
  });

  it("counts fully answered groups from the first", () => {
    const groups = groupQuestions(table);
    expect(answeredGroups(groups, {})).toBe(0);
    expect(answeredGroups(groups, { who: { picks: ["guests"] } })).toBe(0);
    expect(answeredGroups(groups, { who: { picks: ["guests"] }, entry: { youDecide: true } })).toBe(1);
    expect(answeredGroups(groups, fillAnswers(table, {}, "picks"))).toBe(groups.length);
  });

  it("fills only open questions, from a group on", () => {
    const filled = fillAnswers(table, { who: { picks: ["staff"] } }, "youDecide", 1);
    expect(filled.who).toEqual({ picks: ["staff"] });
    expect(filled.entry).toBeUndefined();
    expect(filled.actions).toEqual({ youDecide: true });
    expect(filled.priority).toEqual({ youDecide: true });
  });
});

describe("the preview grows part by part", () => {
  it("starts with one part and grows with each group", () => {
    const start = previewAfter(table, 0);
    expect(start).toMatchObject({ screenId: "menu", reveal: 1 });
    const one = previewAfter(table, 1);
    expect(one).toMatchObject({ screenId: "menu", reveal: 3 });
    const three = previewAfter(table, 3);
    expect(three.screenId).toBe("bill");
    expect(three.screens.map((s) => s.id)).toEqual(["menu", "bill"]);
  });

  it("shows every screen complete once the interview is over", () => {
    const all = previewAfter(table, "all");
    expect(all.screens).toHaveLength(table.preview.screens.length);
    for (const s of all.screens) {
      expect(s.reveal).toBe(table.preview.screens.find((x) => x.id === s.id)?.blocks.length);
    }
  });

  it("never reveals more parts than a screen has, in every scenario", () => {
    for (const s of SCENARIOS) {
      const groups = groupQuestions(s).length;
      for (let g = 0; g <= groups; g++) {
        const p = previewAfter(s, g);
        const max = s.preview.screens.find((x) => x.id === p.screenId)?.blocks.length ?? 0;
        expect(p.reveal).toBeLessThanOrEqual(max);
        expect(p.reveal).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("tells what changed after each group", () => {
    expect(ackAfterGroup(table, 0)).toMatch(/added 2 parts to the Menu screen/);
    expect(ackAfterGroup(table, 1)).toMatch(/Menu/);
    expect(ackAfterGroup(table, 2)).toMatch(/started the Bill screen/);
    expect(ackAfterGroup(table, 3)).toMatch(/everything/);
  });
});

describe("the Brief", () => {
  it("keeps the scenario's words for recommended answers", () => {
    const doc = briefDoc(table, { answers: fillAnswers(table, {}, "picks") });
    const paying = doc.sections.flatMap((s) => s.rows).find((r) => r.label === "Paying");
    expect(paying).toMatchObject({ value: "Card or phone wallet, with an emailed receipt", assumed: false });
    expect(doc.assumed).toEqual([]);
    expect(doc.version).toBe(1);
  });

  it("shows the person's own answer where it differs", () => {
    const doc = briefDoc(table, { answers: { pay: { picks: ["upi", "cash"] } } });
    const paying = doc.sections.flatMap((s) => s.rows).find((r) => r.label === "Paying");
    expect(paying).toMatchObject({ value: "UPI, Cash with the waiter", yours: true, assumed: false });
  });

  it("lists answers decided for the person under We assumed", () => {
    const doc = briefDoc(table, { answers: fillAnswers(table, {}, "youDecide") });
    expect(doc.assumed).toHaveLength(table.questions.length);
    const paying = doc.sections.flatMap((s) => s.rows).find((r) => r.label === "Paying");
    expect(paying?.assumed).toBe(true);
  });

  it("carries notes typed before Gate 1 and the version", () => {
    const at = "2026-12-23T00:00:00.000Z";
    const doc = briefDoc(table, {
      answers: {},
      briefVersion: 2,
      notes: [
        { id: "n1", text: "Gluten free tags", stage: "interview", after: "g0", at },
        { id: "n2", text: "Later idea", stage: "plan", after: "plan", at },
      ],
    });
    expect(doc.notes).toEqual(["Gluten free tags"]);
    expect(doc.version).toBe(2);
  });
});

describe("research", () => {
  it("plays events by time and measures coverage", () => {
    const start = researchAt(table.research, 0);
    expect(start.shown).toHaveLength(1);
    expect(start.coverage).toBe(0);
    expect(start.done).toBe(false);
    expect(start.checks.length).toBeGreaterThan(0);
    const end = researchAt(table.research, 1e9);
    expect(end.done).toBe(true);
    expect(end.coverage).toBe(1);
    expect(end.confirms).toHaveLength(1);
    expect(end.searches).toBeGreaterThan(0);
  });
});

describe("the plan", () => {
  it("counts areas and screens and carries confirmed research items", () => {
    const index = table.research.findIndex((e) => e.kind === "confirm");
    const doc = planDoc(table, { answers: {}, researchChoices: { [index]: "Leave tips out" } });
    expect(doc.counts.areas).toBe(table.plan.areas.length);
    expect(doc.counts.screens).toBe(13);
    expect(doc.confirmed).toEqual([{ text: table.research[index]?.text, choice: "Leave tips out" }]);
  });
});

describe("hashes", () => {
  it("is stable whatever the key order", () => {
    expect(stableStringify({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe('{"a":[2,{"c":4,"d":3}],"b":1}');
    expect(stableStringify({ a: undefined, b: null })).toBe('{"b":null}');
  });

  it("gives 7 hex characters that change with the content", async () => {
    const one = await shortHash({ a: 1, b: 2 });
    expect(one).toMatch(/^[0-9a-f]{7}$/);
    expect(await shortHash({ b: 2, a: 1 })).toBe(one);
    expect(await shortHash({ a: 1, b: 3 })).not.toBe(one);
  });
});

describe("checkpoints and stage jumps", () => {
  it("names where the conversation is", () => {
    expect(checkpointOf(table, project())).toBe("start");
    expect(checkpointOf(table, project({ answers: fillAnswers(table, {}, "picks") }))).toBe("g3");
    expect(checkpointOf(table, project({ stage: "research" }))).toBe("research");
  });

  it("jumps forward with recommended answers and both approvals", async () => {
    const patch = await jumpPatch(table, project(), "handoff");
    expect(patch.stage).toBe("handoff");
    expect(answeredGroups(groupQuestions(table), patch.answers ?? {})).toBe(4);
    expect(patch.briefApproval?.hash).toMatch(/^[0-9a-f]{7}$/);
    expect(patch.planApproval?.version).toBe(1);
    expect(patch.researchDone).toBe(true);
    // the approval names the hash of the Brief as it reads now
    const brief = briefDoc(table, { answers: patch.answers ?? {} });
    expect(patch.briefApproval?.hash).toBe(await shortHash(brief));
  });

  it("jumps to a gate without its approval", async () => {
    const brief = await jumpPatch(table, project(), "brief");
    expect(brief.briefApproval).toBeUndefined();
    const plan = await jumpPatch(table, project(), "plan");
    expect(plan.briefApproval).toBeDefined();
    expect(plan.planApproval).toBeUndefined();
    expect(plan.researchDone).toBe(true);
  });

  it("keeps answers already given and drops later notes when going back", async () => {
    const at = "2026-12-23T00:00:00.000Z";
    const p = project({
      stage: "plan",
      answers: { who: { picks: ["staff"] } },
      notes: [
        { id: "n1", text: "a", stage: "brief", after: "brief", at },
        { id: "n2", text: "b", stage: "plan", after: "plan", at },
      ],
    });
    const patch = await jumpPatch(table, p, "brief");
    expect(patch.answers?.who).toEqual({ picks: ["staff"] });
    expect(patch.notes?.map((n) => n.id)).toEqual(["n1"]);
    const reset = await jumpPatch(table, p, "interview");
    expect(reset.answers).toEqual({});
    expect(reset.notes).toEqual([]);
  });
});

describe("project titles", () => {
  it("never end on a joining word", () => {
    expect(titleFromIdea("Let members book yoga classes and buy class passes")).toBe(
      "Let members book yoga classes",
    );
    expect(titleFromIdea("Let patients book appointments at our clinic and get reminders")).toBe(
      "Let patients book appointments",
    );
    expect(titleFromIdea("Let patients book appointments at our clinic")).toBe(
      "Let patients book appointments at our clinic",
    );
    expect(titleFromIdea("Let guests order dinner and pay from their table")).toBe(
      "Let guests order dinner and pay",
    );
    expect(titleFromIdea("Let site supervisors do daily safety checks and report hazards")).toBe(
      "Let site supervisors do daily safety checks",
    );
    expect(titleFromIdea("Track my plants")).toBe("Track my plants");
    expect(titleFromIdea("  a dog walking app.  ")).toBe("A dog walking app");
    expect(titleFromIdea("")).toBe("New app");
  });
});
