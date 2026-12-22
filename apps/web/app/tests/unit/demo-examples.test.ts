import { describe, expect, it } from "vitest";
import { SCENARIOS, scenarioById } from "~/demo";
import { EXAMPLE_SEEDS, exampleApprovals, exampleProjects } from "~/demo/examples";
import { useProjects } from "~/demo/projects";
import type { Scenario } from "~/demo/types";
import { briefDoc, isConsistent, planDoc, shortHash, stageIndex } from "~/demo/workspace";

const NOW = new Date("2026-12-23T12:00:00Z");

describe("example projects", () => {
  it("has one example per scenario, each at another stage", () => {
    expect(EXAMPLE_SEEDS.map((s) => s.scenario).sort()).toEqual(SCENARIOS.map((s) => s.id).sort());
    expect(new Set(EXAMPLE_SEEDS.map((s) => s.stage)).size).toBe(EXAMPLE_SEEDS.length);
  });

  it("are marked as examples, named after their scenario and ordered by their last change", () => {
    const list = exampleProjects(NOW);
    expect(list).toHaveLength(EXAMPLE_SEEDS.length);
    for (const p of list) {
      const scenario = scenarioById(p.scenarioId) as Scenario;
      expect(p.example).toBe(true);
      expect(p.id).toBe(`example-${scenario.id}`);
      expect(p.title).toBe(scenario.title);
      expect(p.idea).toBe(scenario.idea);
      expect(Date.parse(p.createdAt)).toBeLessThan(Date.parse(p.updatedAt));
      expect(Date.parse(p.updatedAt)).toBeLessThan(NOW.getTime());
    }
  });

  it("open at their stage: answers given, earlier gates approved by the hash of what is shown", async () => {
    for (const bare of exampleProjects(NOW)) {
      const scenario = scenarioById(bare.scenarioId) as Scenario;
      const p = { ...bare, ...(await exampleApprovals(bare)) };
      expect(isConsistent(scenario, p)).toBe(true);
      const at = stageIndex(p.stage);
      if (at > stageIndex("brief")) {
        expect(p.briefApproval?.hash).toBe(await shortHash(briefDoc(scenario, p)));
        expect(Date.parse(p.briefApproval?.at ?? "")).toBeLessThanOrEqual(Date.parse(p.updatedAt));
      } else {
        expect(p.briefApproval).toBeUndefined();
      }
      if (at > stageIndex("plan")) {
        expect(p.planApproval?.hash).toBe(await shortHash(planDoc(scenario, p)));
      } else {
        expect(p.planApproval).toBeUndefined();
      }
      expect(p.researchDone).toBe(at > stageIndex("research"));
    }
  });

  it("are added once, with their approvals, and never come back after a delete", async () => {
    const store = useProjects;
    store.setState({ projects: {}, seeded: false });
    store.getState().seedExamples();
    const ids = Object.keys(store.getState().projects);
    expect(ids).toHaveLength(EXAMPLE_SEEDS.length);
    await new Promise((r) => setTimeout(r, 20));
    for (const p of Object.values(store.getState().projects)) {
      const scenario = scenarioById(p.scenarioId) as Scenario;
      expect(isConsistent(scenario, p)).toBe(true);
    }
    for (const id of ids) store.getState().remove(id);
    store.getState().seedExamples();
    expect(store.getState().projects).toEqual({});
  });
});
