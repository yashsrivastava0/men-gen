import { describe, expect, it } from "vitest";
import { type Json, object, rows } from "~/session/live/json";
import {
  filesToRead,
  LOOK_FILE,
  movesFor,
  NO_VIEWS,
  outlineOf,
  partsOf,
  planOf,
  screensWithoutKind,
} from "~/session/live/spec-plan";
import { savedViews } from "./live-spec-saved";

const small = savedViews("spec-run-1");
const large = savedViews("spec-run-3");

describe("a small app Spec could not finish", () => {
  const outline = outlineOf(small);

  it("has its app, areas and screens, and no kinds of user because Spec names none", () => {
    expect(outline.apps).toEqual([{ id: "app-1", name: "One app for everybody", kind: "phone" }]);
    expect(outline.areas.map((a) => a.name)).toEqual(["Account", "Sign-up and a profile page"]);
    expect(outline.roles).toEqual([]);
    expect(planOf(small, 1).access).toEqual([]);
  });

  it("knows what comes later", () => {
    const later = outline.screens.filter((s) => s.release === "later").map((s) => s.id);
    expect(later).toEqual(["SCR-004", "SCR-005", "SCR-S001"]);
    expect(planOf(small, 1).later).toContainEqual({
      name: "Sign-up and a profile page",
      why: "The Brief keeps it for later, and nothing in the first version needs it.",
    });
  });

  it("gives a screen its words, by how much they matter", () => {
    const signIn = outline.screens.find((s) => s.id === "SCR-001");
    expect(signIn?.parts?.map((p) => [p.name, p.importance])).toEqual([
      ["Credentials", "must"],
      ["Methods", "should"],
      ["Problem", "should"],
    ]);
    expect(signIn?.actions).toEqual(["Choose method", "Submit credentials"]);
    // no view says what kind of screen it is
    expect(signIn).not.toHaveProperty("pattern");
  });

  it("says what stands in the way, each thing once", () => {
    const { check } = planOf(small, 1);
    expect(check.state).toBe("needs_you");
    expect(check.items[0]).toMatchObject({
      text: expect.stringMatching(/^It is not settled yet who may see or do this: Sign in\b/),
      blocking: true,
      ours: true,
    });
    expect(new Set(check.items.map((i) => i.text)).size).toBe(check.items.length);
  });
});

describe("a large app", () => {
  const plan = planOf(large, 2);

  it("has every screen, in the area and for the roles Spec names", () => {
    expect(plan.version).toBe(2);
    expect(plan.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(plan.screens).toHaveLength(36);
    expect(plan.roles).toHaveLength(9);
    expect(plan.areas.map((a) => a.name)).toEqual(["Main", "Account and help"]);
    expect(plan.access).toHaveLength(2);
    for (const row of plan.access) expect(row.levels).toHaveLength(plan.roles.length);
    expect(plan.files.length).toBeGreaterThan(20);
  });

  it("begins every name with a capital and never names an agent of ours", () => {
    expect(plan.screens[0]?.name).toBe("Appointment booking and management");
    const shown = JSON.stringify({ ...plan, files: [] });
    expect(shown).not.toMatch(/\bCompass\b/);
  });

  it("says a thing to confirm once", () => {
    const texts = plan.confirm.map((c) => c.text);
    expect(new Set(texts).size).toBe(texts.length);
    expect(texts.length).toBeLessThan(rows(object(large.g2).confirm_list).length);
  });

  it("tells that it was read a second time", () => {
    expect(plan.check).toEqual({
      state: "needs_you",
      items: [
        {
          id: "check-read",
          text: expect.stringMatching(/^The second reading found 29 things.*\. 29 corrections were made\.$/),
          blocking: false,
        },
      ],
    });
  });

  it("links only to rules on the web", () => {
    expect(plan.storeRules.length).toBeGreaterThan(0);
    for (const rule of plan.storeRules) if (rule.url) expect(rule.url).toMatch(/^https:\/\//);
  });
});

describe("the first version or later", () => {
  it("puts a screen and its details together, and leaves out what cannot move", () => {
    const parts = partsOf(large.g15);
    expect(parts[0]).toEqual({
      id: "part-1",
      name: "Appointment booking and management",
      later: false,
      screens: ["SCR-S001", "SCR-S002", "SCR-S003"],
    });
    expect(parts.flatMap((p) => p.screens)).not.toContain("SCR-S008");
    expect(parts.every((p) => !p.later)).toBe(true);
  });

  it("goes by the name of the feature for what waits", () => {
    const waiting = partsOf(small.g15).filter((p) => p.later);
    expect(waiting[0]).toMatchObject({ name: "Sign-up and a profile page", screens: ["SCR-004", "SCR-005"] });
  });

  it("moves only what changed sides, both ways", () => {
    const parts = [
      { id: "a", name: "A", later: false, screens: ["1", "2"] },
      { id: "b", name: "B", later: false, screens: ["3"] },
      { id: "c", name: "C", later: true, screens: ["4"] },
      { id: "d", name: "D", later: true, screens: ["5"] },
    ];
    expect(movesFor(parts, ["a", "d"])).toEqual([
      { item: "1", to: "later" },
      { item: "2", to: "later" },
      { item: "4", to: "in" },
    ]);
    expect(movesFor(parts, ["c", "d"])).toEqual([]);
  });

  it("shows a screen in the first version while the person decides about it", () => {
    const outline = outlineOf(small, partsOf(small.g15));
    const asked = outline.screens.find((s) => s.id === "SCR-004");
    expect(asked?.release).toBe("first");
    expect(asked?.featureIds).toHaveLength(1);
  });

  it("goes by area when there would be more than 24 things to decide about", () => {
    const inventory = Array.from({ length: 30 }, (_, i) => ({
      id: `SCR-${i}`,
      title: `Thing ${i}`,
      module: i < 10 ? "Orders" : "Stock",
      phase: "Phase 1",
      movable: true,
    }));
    expect(partsOf({ inventory }).map((p) => [p.name, p.screens.length])).toEqual([
      ["Orders", 10],
      ["Stock", 20],
    ]);
  });
});

describe("what only the files say", () => {
  const files = {
    "modules/MOD-001/module.md":
      "# Account\nPeople sign in here.\n\n- SCR-001 Sign in (auth)\n- SCR-002 Verify (nonsense)\n",
    "screens/SCR-002.md": "---\nid: SCR-002\nscreen_type: confirmation\n---\n",
    [LOOK_FILE]: "DIR-S001 Morning Breath: mood calm_trust; density airy\nseed colour: #D9773F (warm)\n",
  };

  it("reads the kind of a screen, what an area is for and the look", () => {
    const plan = planOf({ ...small, files }, 1);
    expect(plan.screens.find((s) => s.id === "SCR-001")?.pattern).toBe("auth");
    expect(plan.screens.find((s) => s.id === "SCR-002")?.pattern).toBe("confirmation");
    expect(plan.areas[0]?.purpose).toBe("People sign in here.");
    expect(plan.look).toEqual({ words: ["Morning Breath", "Calm trust"], accent: "#D9773F" });
  });

  it("asks only for files that are there, and for a screen's own only when its kind is unknown", () => {
    const tree = {
      files: [
        ...Object.keys(files).map((path) => ({ path, tokens: 1 })),
        { path: "screens/SCR-001.md", tokens: 1 },
        { path: "AGENTS.md", tokens: 1 },
      ],
    };
    expect(filesToRead(tree)).toEqual(["modules/MOD-001/module.md", LOOK_FILE]);
    const known = { "modules/MOD-001/module.md": files["modules/MOD-001/module.md"] };
    expect(screensWithoutKind({ ...small, tree, files: known })).toEqual(["screens/SCR-002.md"]);
  });
});

describe("answers of another shape", () => {
  it("make an empty plan, not a broken page", () => {
    const strange: Json = { app_map: "x", inventory: [null, 3, { id: 5 }], roles: {}, waiting: null };
    const plan = planOf({ ...NO_VIEWS, g15: strange, g2: [], graph: 1, data: "no", tree: null }, 1);
    expect(plan.screens).toEqual([]);
    expect(plan.check.state).toBe("not_run");
    expect(partsOf(null)).toEqual([]);
  });

  it("keep text as text", () => {
    const g15 = { inventory: [{ id: "S", title: "<img src=x onerror=1>", module: "M", phase: "Phase 1" }] };
    expect(outlineOf({ ...NO_VIEWS, g15 }).screens[0]?.name).toBe("<img src=x onerror=1>");
  });
});
