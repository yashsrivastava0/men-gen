import { describe, expect, it } from "vitest";
import { combine, cut, drawLook, layoutOf, type Shape } from "~/lib/lookDraw";
import { parse } from "~/lib/markdown";
import {
  answersToSend,
  answerText,
  isAnswered,
  sameAnswer,
  togglePick,
  withOwnWords,
  withStrength,
} from "~/session/answers";
import { featureAnswer, featureGroups, tally, withDecision, withFeatureWords } from "~/session/features";
import { groupTitle } from "~/session/groups";
import type { Batch, Card, ScreenSketch } from "~/session/types";

const card: Card = {
  id: "Q-1",
  type: "features",
  question: "What should it do?",
  options: [
    { id: "A", label: "Join", group: "getting_in", decision: "first" },
    { id: "B", label: "Chat", group: "between_people", decision: "later", fromUser: true },
    { id: "C", label: "Pay", group: "between_people" },
  ],
  allowOther: true,
  allowDecide: true,
  allowSkip: true,
};
const batch: Batch = { id: "b", groups: [{ id: "g", title: "G", cards: [card] }] };

describe("the feature card", () => {
  it("stands as Compass set it, and one touch changes one line", () => {
    expect(featureAnswer(card, undefined).choices).toEqual({ A: "first", B: "later", C: "first" });
    const changed = withDecision(card, undefined, "C", "no");
    expect(changed).toEqual({ kind: "features", choices: { A: "first", B: "later", C: "no" } });
    expect(tally(featureAnswer(card, changed).choices)).toBe("1 in the first version, 1 later, 1 not wanted");
    expect(isAnswered(changed)).toBe(true);
    expect(answerText(card, withFeatureWords(card, changed, "a map"))).toContain("a map");
    expect(sameAnswer(changed, withDecision(card, changed, "C", "no"))).toBe(true);
    expect(sameAnswer(changed, withDecision(card, changed, "C", "later"))).toBe(false);
  });

  it("is sent as it stands when nobody touches it, unless the rest is left to us", () => {
    expect(answersToSend(batch, {}, false)["Q-1"]).toMatchObject({ kind: "features" });
    expect(answersToSend(batch, {}, true)["Q-1"]).toEqual({ kind: "decide" });
  });

  it("is grouped, in the order of the card", () => {
    expect(featureGroups(card).map((g) => [g.id, g.options.length])).toEqual([
      ["getting_in", 1],
      ["between_people", 2],
    ]);
    expect(groupTitle("between_people")).toBe("Between people");
    expect(groupTitle("main_thing", "hi")).toBe("मुख्य काम");
    expect(groupTitle("something_new")).toBe("Something new");
  });
});

const sketch: ScreenSketch = {
  title: "Tools on our street",
  items: ["Drill", "Ladder", "Saw"],
  details: ["Free", "Lent", "Free"],
  action: "Ask to borrow",
  places: ["Tools", "Mine"],
  layout: "list",
};
const palette = {
  name: "Green",
  ground: "#f0f5f0",
  card: "#ffffff",
  text: "#102010",
  quietText: "#405040",
  main: "#1f6f43",
  textOnMain: "#ffffff",
  second: "#d0e8d8",
  textOnSecond: "#102010",
};
const look: Card = {
  id: "Q-9",
  type: "look",
  lookPart: "colours",
  sketch,
  question: "Which colours?",
  options: [
    { id: "a", label: "Green", drawing: { colours: palette } },
    { id: "b", label: "Blue" },
  ],
  allowOther: true,
  allowDecide: true,
  allowSkip: true,
};

describe("a look card", () => {
  it("keeps one pick and the person's words side by side, and how firm it is", () => {
    let answer = togglePick(look, undefined, "a");
    answer = withOwnWords(look, answer, "our green is #1F6F43");
    answer = withStrength(look, answer, "rule");
    expect(answer).toEqual({ kind: "picks", ids: ["a"], text: "our green is #1F6F43", strength: "rule" });
    // the other option replaces the pick, the words and the firmness stay
    expect(togglePick(look, answer, "b")).toMatchObject({ ids: ["b"], strength: "rule" });
    expect(answerText(look, answer)).toContain("it must be so");
  });

  it("draws the person's own screen in every layout, and an unknown one as a list", () => {
    const texts = (shapes: Shape[]) => shapes.flatMap((s) => (s.k === "text" ? [s.text] : []));
    for (const layout of ["one_large", "picture_cards", "list", "grid", "map", "timeline", "dashboard"]) {
      const shapes = drawLook({ ...sketch, layout }, { colours: palette, round: 2, density: "full" });
      expect(texts(shapes)).toContain("Ask to borrow");
      expect(texts(shapes).join(" ")).toContain("Drill");
      for (const s of shapes) if (s.k === "rect") expect(s.w).toBeGreaterThan(0);
    }
    expect(layoutOf("carousel")).toBe("list");
    expect(drawLook({ ...sketch, layout: "carousel" })).toEqual(drawLook(sketch));
  });

  it("puts the colours of a palette, else quiet ones for light or dark", () => {
    const fill = (shapes: Shape[]) => (shapes[0] as Extract<Shape, { k: "rect" }>).fill;
    expect(fill(drawLook(sketch, { colours: palette }))).toBe(palette.ground);
    expect(fill(drawLook(sketch, { dark: true }))).not.toBe(fill(drawLook(sketch)));
    expect(combine({ round: 2 }, { colours: palette }, undefined)).toEqual({ round: 2, colours: palette });
    expect(cut("Pressure washer for the whole street", 60, 10).endsWith("…")).toBe(true);
  });
});

describe("the whole document", () => {
  it("is read as headings, lists and tables, never as markup", () => {
    const blocks = parse(
      "# A\n\nWords **bold** <script>x</script>\n\n- one\n  - two\n\n| a | b |\n|---|---|\n| 1 | 2 \\| 3 |\n\n> said\n\n---\n",
    );
    expect(blocks.map((b) => b.k)).toEqual(["heading", "text", "list", "table", "quote", "rule"]);
    expect(blocks[1]).toMatchObject({ text: expect.stringContaining("<script>") });
    expect(blocks[2]).toMatchObject({ items: [{ depth: 0 }, { depth: 1 }] });
    expect(blocks[3]).toMatchObject({ head: ["a", "b"], rows: [["1", "2 | 3"]] });
  });
});
