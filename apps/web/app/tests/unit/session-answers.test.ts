import { describe, expect, it } from "vitest";
import {
  answersToSend,
  answerText,
  leftToUs,
  movePick,
  rankList,
  togglePick,
  usualExtra,
  usualIds,
  usualText,
  withExample,
  withField,
  withRank,
} from "~/session/answers";
import type { Answer, Batch, Card } from "~/session/types";

const card = (id: string, type: Card["type"], patch: Partial<Card> = {}): Card => ({
  id,
  type,
  question: `Question ${id}?`,
  options:
    type === "open"
      ? []
      : [
          { id: "a", label: "Alpha" },
          { id: "b", label: "Beta" },
          { id: "c", label: "Gamma" },
        ],
  allowOther: true,
  allowDecide: true,
  allowSkip: true,
  ...patch,
});

const batch: Batch = {
  id: "b1",
  groups: [
    { id: "g1", title: "One", cards: [card("q1", "choose_one"), card("q2", "pick_many")] },
    { id: "g2", title: "Two", cards: [card("q3", "open")] },
  ],
};

describe("ranking", () => {
  const rank = card("r", "rank");
  it("lists what has a number first, the rest as asked", () => {
    const answer = togglePick(rank, togglePick(rank, undefined, "c"), "a");
    expect(rankList(rank, answer)).toEqual(["c", "a", "b"]);
    expect(rankList(rank, undefined)).toEqual(["a", "b", "c"]);
    // taking a number back returns the option to its old place
    expect(rankList(rank, togglePick(rank, answer, "c"))).toEqual(["a", "b", "c"]);
  });
  it("a new order keeps the person's own words", () => {
    const answer: Answer = { kind: "picks", ids: ["a", "b"], text: "Speed" };
    expect(withRank(answer, movePick(["a", "b"], "b", 0))).toEqual({
      kind: "picks",
      ids: ["b", "a"],
      text: "Speed",
    });
    expect(withRank(undefined, ["a"])).toEqual({ kind: "picks", ids: ["a"] });
  });
});

describe("examples of an open question", () => {
  const open = card("o", "open", { examples: ["Free until noon.", "Never."] });
  it("fill an empty field, replace each other, and go away with a second tap", () => {
    const one = withExample(open, undefined, "Free until noon.");
    expect(one).toEqual({ kind: "text", text: "Free until noon." });
    expect(withExample(open, one, "Never.")).toEqual({ kind: "text", text: "Never." });
    expect(withExample(open, one, "Free until noon.")).toEqual({ kind: "text", text: "" });
  });
  it("never delete what the person wrote", () => {
    expect(withExample(open, { kind: "text", text: "Members only. " }, "Never.")).toEqual({
      kind: "text",
      text: "Members only. Never.",
    });
  });
});

describe("what we would take", () => {
  it("is the options its words name, and no others", () => {
    const people = card("p", "pick_many", {
      options: [
        { id: "f", label: "Farmers" },
        { id: "s", label: "Shops" },
        { id: "k", label: "Shopkeepers" },
        { id: "d", label: "Drivers, own trucks" },
      ],
      decideAs: "farmers, shops; Drivers, own trucks and a few others",
    });
    expect(usualIds(people)).toEqual(["f", "s", "d"]);
    expect(usualIds(card("q", "choose_one"))).toEqual([]);
  });
  it("reads as a list: a dot between the options, commas stay inside our own words", () => {
    const options = [
      { id: "p", label: "Buy a pack" },
      { id: "m", label: "Join a plan" },
    ];
    const said = (decideAs?: string) => usualText(card("p", "pick_many", { options, decideAs }));
    expect(said("Buy a pack, Join a plan, Also a pass, for regulars")).toBe(
      "Buy a pack\u00a0· Join a plan\u00a0· Also a pass, for regulars",
    );
    expect(said("Join a plan")).toBe("Join a plan");
    expect(said()).toBeNull();
  });
  it("knows what we would add to the options that are marked", () => {
    const options = [
      { id: "c", label: "Phone and code" },
      { id: "e", label: "Email" },
      { id: "s", label: "Shared accounts" },
    ];
    const extra = (decideAs?: string) => usualExtra(card("p", "pick_many", { options, decideAs }));
    expect(extra("Phone and code, Shared accounts, Phone for drivers, email for the manager")).toBe(
      "Phone for drivers, email for the manager",
    );
    expect(extra("Phone and code, Email")).toBe("");
    expect(extra("Only by invitation")).toBe("Only by invitation");
    expect(extra()).toBe("");
  });
});

describe("an answer in words", () => {
  it("sets several picks apart, so that no capital stands inside a sentence", () => {
    const many = card("m", "pick_many");
    expect(answerText(many, { kind: "picks", ids: ["a"] })).toBe("Alpha");
    expect(answerText(many, { kind: "picks", ids: ["a", "c"], text: "In Hindi too" })).toBe(
      "Alpha\u00a0· Gamma\u00a0· In Hindi too",
    );
  });
});

describe("a form", () => {
  it("keeps its other fields", () => {
    const form = card("f", "form", {
      options: [],
      fields: [
        { id: "city", label: "City" },
        { id: "lang", label: "Languages" },
      ],
    });
    const answer = withField(withField(undefined, "city", "Pune"), "lang", "Marathi");
    expect(answerText(form, answer)).toBe("City: Pune\u00a0· Languages: Marathi");
    expect(answerText(form, withField(answer, "city", " "))).toBe("Languages: Marathi");
  });
});

describe("sending a group", () => {
  const drafts: Record<string, Answer> = {
    q1: { kind: "picks", ids: ["a"] },
    q2: { kind: "picks", ids: [] },
  };
  it("sends every question once; a blank one is a skip, or ours to decide", () => {
    expect(answersToSend(batch, drafts, false)).toEqual({
      q1: { kind: "picks", ids: ["a"] },
      q2: { kind: "skip" },
      q3: { kind: "skip" },
    });
    expect(answersToSend(batch, drafts, true)).toMatchObject({
      q2: { kind: "decide" },
      q3: { kind: "decide" },
    });
  });
  it("counts what is left to us: here, and about how many are to come", () => {
    expect(leftToUs(batch, drafts, { answered: 0, about: 12 })).toEqual({ here: 2, later: 9 });
    expect(leftToUs(batch, {}, { answered: 11, about: 12 })).toEqual({ here: 3, later: 0 });
    expect(leftToUs(batch, {}, { answered: 14, about: null })).toEqual({ here: 3, later: null });
    expect(leftToUs({ ...batch, closing: true }, drafts, { answered: 4, about: 12 })).toEqual({
      here: 2,
      later: 0,
    });
  });
});
