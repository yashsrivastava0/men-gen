import { describe, expect, it } from "vitest";
import {
  type Asked,
  askedCard,
  askedGroups,
  decided,
  recordOf,
  toCompass,
} from "~/session/live/compass-cards";
import { type Json, object, rows } from "~/session/live/json";
import type { Answer } from "~/session/types";
import { saved } from "./live-compass-saved";

const batches = (name: string) =>
  rows(saved(name).items)
    .filter((i) => i.type === "question_batch")
    .map((i) => object(i.payload));

const OPTIONS = [
  { id: "A", label: "Pick up in the shop", description: "No delivery" },
  { id: "B", label: "We deliver", recommended: true, reason: "Most bakeries do" },
];
const ask = (more: Json): Asked => {
  const asked = askedCard({ id: "Q-1", question: "How do they get it?", type: "choose_one", ...more });
  if (!asked) throw new Error("no question");
  return asked;
};
/** What Compass gets, and what the page makes of it when it reads it back. */
const round = (asked: Asked, answer: Answer) => {
  const sent = toCompass(asked, answer);
  return { sent: [sent.action, sent.value, sent.custom_text], back: recordOf(asked, { ...sent }) };
};

describe("Compass's questions", () => {
  it("keep their groups, and one that must be answered cannot be passed on", () => {
    const [first] = batches("small-bakery/15-history");
    const { groups, asked } = askedGroups(first ?? {});
    expect(groups.flatMap((g) => g.cards.map((c) => c.id))).toEqual(["Q-002", "Q-003", "Q-004"]);
    expect(asked[0]).toMatchObject({
      topic: "idea.category",
      card: {
        type: "choose_one",
        allowOther: true,
        allowDecide: true,
        allowSkip: true,
        decideAs: "[mock] People buy or order things",
        language: "en",
      },
    });
    const must = ask({ options: OPTIONS, must_confirm: true }).card;
    expect([must.allowDecide, must.allowSkip]).toEqual([false, false]);
  });

  it("have groups with names of their own, though Compass uses its numbers again", () => {
    const card = (id: string) => ({ id, type: "open_prompt", question: "Q?", slots: ["locales"] });
    const group = (id: string) => ({ id: "G1", title: id, cards: [card(id)] });
    const ids = (batch_id: string) =>
      askedGroups({ batch_id, groups: [group("Q-1"), group("Q-2")] }).groups.map((g) => g.id);
    expect(new Set([...ids("BAT-001"), ...ids("BAT-002")]).size).toBe(4);
    expect(ids("BAT-001")).toEqual(ids("BAT-001"));
  });

  it("are asked in the way the page has for them", () => {
    const type = (more: Json) => ask(more).card.type;
    expect(type({ type: "pick_many", options: OPTIONS })).toBe("pick_many");
    expect(type({ type: "priority", options: OPTIONS })).toBe("rank");
    expect(type({ type: "upload_or_link" })).toBe("file");
    expect(type({ type: "open_prompt" })).toBe("open");
    expect(type({ type: "quick_form", slots: ["context.geo"] })).toBe("open");
    expect(type({ type: "quick_form", slots: ["context.geo", "locales"] })).toBe("form");
    expect(type({ type: "something_new" })).toBe("open");
    expect(type({ type: "something_new", options: OPTIONS })).toBe("choose_one");
  });

  it("without words are not asked", () => {
    expect(askedCard({ id: "Q-1", question: " " })).toBeNull();
    expect(askedGroups({ groups: [{ id: "G1", title: "Empty", cards: [{}] }] }).groups).toEqual([]);
    expect(askedGroups({}).asked).toEqual([]);
  });
});

describe("answers, to Compass and back", () => {
  const one = ask({ options: OPTIONS });
  const many = ask({ type: "pick_many", options: OPTIONS });

  it("a pick is its letter, several are a list", () => {
    expect(round(one, { kind: "picks", ids: ["B"] })).toEqual({
      sent: ["answer", "B", null],
      back: { cardId: "Q-1", answer: { kind: "picks", ids: ["B"] }, text: "We deliver", assumed: false },
    });
    const both: Answer = { kind: "picks", ids: ["B", "A"], text: "By bike" };
    expect(round(many, both)).toMatchObject({
      sent: ["answer", ["B", "A"], "By bike"],
      back: { answer: both },
    });
  });

  it("own words are own words", () => {
    const words: Answer = { kind: "picks", ids: [], text: "By bike" };
    expect(round(one, words)).toMatchObject({
      sent: ["answer", null, "By bike"],
      back: { answer: words, text: "By bike" },
    });
    const open = ask({ type: "open_prompt" });
    expect(round(open, { kind: "text", text: " Neighbours " })).toMatchObject({
      sent: ["answer", "Neighbours", null],
      back: { answer: { kind: "text", text: "Neighbours" }, text: "Neighbours" },
    });
  });

  it("a blank one is a skip, and ours is ours", () => {
    expect(round(one, { kind: "skip" })).toMatchObject({
      sent: ["skip", null, null],
      back: { text: "Skipped" },
    });
    expect(toCompass(one, undefined).action).toBe("skip");
    expect(round(one, { kind: "decide" })).toMatchObject({
      sent: ["you_decide", null, null],
      back: { text: "We deliver", assumed: true },
    });
    expect(recordOf(one, { action: "none" }).text).toBe("None of these");
  });

  it("the fields of a form are kept by their topics", () => {
    const form = ask({ type: "quick_form", slots: ["context.geo", "locales"] });
    const values = { "context.geo": "Porto", locales: "Portuguese" };
    expect(form.card.fields?.map((f) => f.label)).toEqual(["Country and city", "Languages"]);
    expect(round(form, { kind: "fields", values })).toMatchObject({
      sent: ["answer", values, null],
      back: { answer: { kind: "fields", values } },
    });
    const alone = ask({ type: "quick_form", slots: ["context.geo"] });
    expect(round(alone, { kind: "text", text: "Porto" })).toMatchObject({
      sent: ["answer", { "context.geo": "Porto" }, null],
      back: { text: "Porto" },
    });
  });

  it("yes and no work without options of Compass's own", () => {
    const sure = ask({ type: "confirm" });
    expect(round(sure, { kind: "picks", ids: ["yes"] })).toMatchObject({
      sent: ["answer", "yes", null],
      back: { text: "Yes" },
    });
    expect(round(sure, { kind: "picks", ids: ["no"] }).sent).toEqual(["answer", null, "No"]);
    expect(round(sure, { kind: "picks", ids: ["no"] }).back.answer).toMatchObject({ ids: ["no"] });
  });

  it("a changed answer can be left to us only where we know what we would take", () => {
    expect(decided(one)).toEqual({ kind: "picks", ids: ["B"] });
    expect(decided(ask({ type: "open_prompt" }))).toBeNull();
  });
});
