import { describe, expect, it } from "vitest";
import { HOME_CARD, loadRecording } from "~/demo/recordings";
import { appModel, drawScreen, pickedLook } from "~/session/model";
import { emptyState } from "~/session/reducer";
import type { Card, ProjectState } from "~/session/types";

const recording = await loadRecording(HOME_CARD.slug);
const at = (patch: Partial<ProjectState>): ProjectState => ({ ...emptyState(), ...patch });
const sketch = { screenId: HOME_CARD.drawing.heroScreen, reveal: 3 };

const lookCard: Card = {
  id: "Q-look",
  type: "look",
  question: "Which look fits?",
  allowOther: false,
  allowDecide: true,
  allowSkip: false,
  options: [
    { id: "calm", label: "Calm", look: { accent: "#225544", round: 2, density: "calm" } },
    {
      id: "bold",
      label: "Bold",
      look: { accent: "#aa2200", onAccent: "#fff8f0", round: 0, density: "full" },
    },
  ],
};
const asked = [
  {
    id: "b1",
    groups: [{ id: "g", title: "Look", cards: [lookCard] }],
    closing: false,
    sentAt: null,
    decidedRest: false,
  },
];

describe("appModel", () => {
  it("shows the example exactly as the homepage did when the idea is the example's", () => {
    const s = at({ idea: recording.idea, title: recording.title });
    expect(appModel(s, recording)).toBe(recording.drawing.preview);
  });

  it("puts the person's own name on an example that fits their idea", () => {
    const s = at({ idea: "A menu for my pizza restaurant", title: "Menu for my pizza restaurant" });
    const model = appModel(s, recording);
    expect(model.appName).toBe("Menu for my pizza");
    expect(JSON.stringify(model)).not.toContain(recording.title);
    expect(model.accent).toBe(recording.drawing.preview.accent);
  });

  it("never dresses a stranger's example up as the person's app", () => {
    const idea = { idea: "A diary for beekeepers", title: "Diary for beekeepers" };
    // first what the homepage showed: a neutral sketch with their title
    expect(appModel(at(idea), recording).appName).toBe("Diary for beekeepers");
    // then the example, under its own name
    expect(appModel(at({ ...idea, sketch }), recording)).toBe(recording.drawing.preview);
  });

  it("draws a live project from its own title", () => {
    const model = appModel(at({ idea: "x", title: "Hive notes" }), null);
    expect(model.appName).toBe("Hive notes");
    expect(model.accent).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe("pickedLook", () => {
  it("is nothing until a look is picked", () => {
    expect(pickedLook(at({ batches: asked }))).toBeUndefined();
  });

  it("follows the draft at once, and the phone takes it over", () => {
    const s = at({ batches: asked, idea: recording.idea, title: recording.title });
    const look = pickedLook(s, { "Q-look": { kind: "picks", ids: ["bold"] } });
    expect(look?.accent).toBe("#aa2200");
    const model = appModel(s, recording, look);
    expect(model.accent).toBe("#aa2200");
    expect(model.onAccent).toBe("#fff8f0");
    expect(model.look).toMatchObject({ round: 0, density: "full" });
  });
});

describe("drawScreen", () => {
  it("uses the drawn screen when there is one, and sketches the others once", () => {
    const { preview } = recording.drawing;
    const known = preview.screens[0];
    if (!known) throw new Error("no screens");
    const base = { id: "s1", name: "Menu", pattern: "list" as const, purpose: "", areaId: "a" };
    expect(drawScreen(preview, { ...base, previewId: known.id } as never)).toBe(known);
    const other = { ...base, id: "s2", name: "Orders" } as never;
    const first = drawScreen(preview, other);
    expect(first.blocks.length).toBeGreaterThan(2);
    expect(drawScreen(preview, other)).toBe(first);
  });
});
