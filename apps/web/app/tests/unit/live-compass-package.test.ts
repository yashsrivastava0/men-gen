import { describe, expect, it } from "vitest";
import { askedGroups, recordOf, toCompass } from "~/session/live/compass-cards";
import { packagePage } from "~/session/live/compass-package";
import { CompassStory, type Item } from "~/session/live/compass-story";
import { shortQuestion, topicLabel } from "~/session/live/compass-words";
import type { Json } from "~/session/live/json";
import { emptyState, openBatch, reduce } from "~/session/reducer";
import type { StudioEvent } from "~/session/types";
import page from "./package-page.fixture.json";

/* The shapes of the complete package as Compass sends them: feature card, look cards, approval page. */

const PALETTE = {
  name: "Moss",
  ground: "#f0f5f0",
  card: "#ffffff",
  text: "#102010",
  quiet_text: "#405040",
  main: "#1f6f43",
  text_on_main: "#ffffff",
  second: "#d0e8d8",
  text_on_second: "#102010",
};
const SKETCH = {
  title: "Tools",
  items: ["Drill"],
  details: ["Free"],
  action: "Ask",
  places: ["Tools"],
  layout: "list",
};
const features = {
  id: "Q-001",
  type: "features",
  origin: "features",
  question: "What should it do?",
  frame: "f",
  slots: [],
  custom_input: { enabled: true },
  options: [
    { id: "f1", label: "Join", group: "getting_in", decision: "first", from_user: true },
    { id: "f2", label: "Chat", group: "between_people", decision: "later" },
  ],
};
const colours = (name: string, id: string) => ({
  id: "Q-010",
  type: "choose_one",
  origin: "look",
  look_part: "colours",
  question: "Which colours?",
  sketch: SKETCH,
  more: true,
  custom_input: { enabled: true },
  options: [{ id, label: name, look: { colours: { ...PALETTE, name } } }],
});
const liked = {
  id: "Q-011",
  type: "open_prompt",
  origin: "look",
  look_part: "liked_app",
  question: "An app you like, and what about it?",
  options: [],
};

function need<T>(list: readonly T[], at: number): T {
  const found = list[at];
  if (!found) throw new Error(`nothing at ${at}`);
  return found;
}

describe("the cards of the package", () => {
  it("reads the feature card and answers it with where every feature goes", () => {
    const { asked } = askedGroups({
      batch_id: "B1",
      groups: [{ id: "G1", title: "What", cards: [features] }],
    });
    const card = asked[0]?.card;
    expect(card?.type).toBe("features");
    expect(card?.options.map((o) => [o.group, o.decision, o.fromUser])).toEqual([
      ["getting_in", "first", true],
      ["between_people", "later", undefined],
    ]);
    const sent = toCompass(need(asked, 0), { kind: "features", choices: { f2: "no" }, text: "a map" });
    expect(sent).toEqual({ action: "answer", value: { f1: "first", f2: "no" }, custom_text: "a map" });
    expect(recordOf(need(asked, 0), { ...sent }).answer).toEqual({
      kind: "features",
      choices: { f1: "first", f2: "no" },
      text: "a map",
    });
    expect(toCompass(need(asked, 0), { kind: "decide" }).action).toBe("you_decide");
  });

  it("draws a look card on the person's screen, and sends wish or rule", () => {
    const { asked } = askedGroups({
      batch_id: "B2",
      groups: [{ id: "G1", title: "Look", cards: [colours("Moss", "p1"), liked] }],
    });
    const card = need(asked, 0).card;
    expect(card).toMatchObject({ type: "look", lookPart: "colours", more: true, sketch: { title: "Tools" } });
    expect(card.options[0]?.drawing?.colours?.main).toBe("#1f6f43");
    expect(asked[1]?.card.type).toBe("open");
    const sent = toCompass(need(asked, 0), {
      kind: "picks",
      ids: ["p1"],
      strength: "rule",
      text: "our green",
    });
    expect(sent).toEqual({ action: "answer", value: "p1", custom_text: "our green", strength: "rule" });
    expect(recordOf(need(asked, 0), { ...sent }).answer).toMatchObject({ strength: "rule" });
    expect(toCompass(need(asked, 1), { kind: "text", text: "like a calm notebook" })).toEqual({
      action: "answer",
      value: "like a calm notebook",
      custom_text: null,
    });
  });

  it("does not paint a colour that is not one", () => {
    const bad = colours("Bad", "p2");
    Object.assign(bad.options[0]?.look.colours ?? {}, { main: "url(x)" });
    const { asked } = askedGroups({ batch_id: "B", groups: [{ id: "G", title: "L", cards: [bad] }] });
    expect(asked[0]?.card.options[0]?.drawing?.colours).toBeUndefined();
  });
});

describe("the talk", () => {
  let clock = Date.parse("2026-12-24T10:00:00Z");
  const item = (out: boolean, turn: string, payload: Json): Item => {
    clock += 1000;
    return { out, type: String(payload.type), turn, payload, at: clock };
  };
  const batch = (turn: string, id: string, cards: unknown[], progress: Json = { target: 7 }) =>
    item(true, turn, {
      type: "question_batch",
      batch_id: id,
      groups: [{ id: "G1", title: "T", cards }],
      progress,
    });
  const play = () => {
    const story = new CompassStory("Tools");
    let state = emptyState();
    const told: StudioEvent[] = [];
    const add = (items: Item[]) => {
      for (const e of story.tell(items, null)) {
        const next = { ...e, seq: told.length + 1 } as StudioEvent;
        told.push(next);
        state = reduce(state, [next]);
      }
    };
    add([item(false, "idea", { type: "user_message", text: "tools" })]);
    return { story, add, state: () => state, told };
  };

  it("counts the questions, and not those about the look", () => {
    const { add, state, told } = play();
    add([batch("idea", "B1", [features])]);
    expect(told.findLast((e) => e.type === "questions.asked")).toMatchObject({
      progress: { answered: 0, about: 7 },
    });
    add([item(false, "a.B1", { type: "batch_answer", batch_id: "B1", answers: [] })]);
    add([batch("a.B1", "B2", [colours("Moss", "p1"), liked])]);
    expect(openBatch(state())).toMatchObject({ look: true });
    expect(state().progress.about).toBeNull();
  });

  it("swaps the options when others are asked for, and keeps the other cards", () => {
    const { story, add, state } = play();
    add([batch("idea", "B2", [colours("Moss", "p1"), liked])]);
    const sent = story.eventOf({ type: "look_more", cardId: "Q-010" }, {});
    expect(sent).toEqual({ event: { type: "look_more", card_id: "Q-010" } });
    add([item(false, "m1", { type: "look_more", card_id: "Q-010" })]);
    add([batch("m1", "B2", [colours("Dusk", "p9")])]);
    const open = openBatch(state());
    const cards = open?.groups.flatMap((g) => g.cards) ?? [];
    expect(cards.map((c) => c.id)).toEqual(["Q-010", "Q-011"]);
    expect(cards[0]?.options.map((o) => o.label)).toEqual(["Dusk"]);
  });

  it("keeps how firm a colour is when the answer is changed later", () => {
    const { story, add } = play();
    add([batch("idea", "B2", [colours("Moss", "p1"), liked])]);
    const change = (strength?: "rule") =>
      story.eventOf(
        {
          type: "change_answer",
          cardId: "Q-010",
          answer: { kind: "picks", ids: ["p1"], ...(strength ? { strength } : {}) },
        },
        {},
      );
    expect(change("rule")).toMatchObject({ event: { type: "answer_edit", value: "p1", strength: "rule" } });
    expect(change()).toEqual({
      event: { type: "answer_edit", card_id: "Q-010", value: "p1", custom_text: null },
    });
  });

  it("sends one touch as a package action", () => {
    const { story } = play();
    const action = { action: "leave_out", target: "FTR-002", decision: "later" } as const;
    expect(story.eventOf({ type: "package_action", action }, {})).toEqual({
      event: { type: "package_action", ...action },
    });
  });
});

describe("the approval page", () => {
  it("is read from what Compass serves, the guesses with a figure first", () => {
    const read = packagePage(page);
    expect(read).toMatchObject({ version: 3, title: "Shed", hash: "a".repeat(64), approvable: true });
    expect(read?.groups.length).toBeGreaterThan(3);
    expect(read?.look?.palette?.main).toMatch(/^#/);
    expect(read?.look?.sketch?.items.length).toBeGreaterThan(0);
    const figures = read?.assumed.map((a) => a.figure) ?? [];
    expect(figures).toEqual([...figures].sort((a, b) => Number(b) - Number(a)));
  });

  it("is not made of something else", () => {
    expect(packagePage({ error: "no" })).toBeNull();
    expect(packagePage(null)).toBeNull();
  });
});

describe("what a person reads", () => {
  it("never names a line by an id", () => {
    expect(topicLabel("domain:N48")).toBe("");
    expect(topicLabel("domain:delivery_responsibility")).toBe("Delivery responsibility");
    expect(shortQuestion("[mock] Somebody cancels late. What then?")).toBe("Somebody cancels late");
    expect(shortQuestion("A neighbour keeps a drill for three weeks and does not say anything")).toMatch(
      /…$/,
    );
  });

  it("says the sentence of the app once", () => {
    const read = packagePage({ ...page, lines: ["We lend tools.", "we lend tools", "Nothing comes back."] });
    expect(read?.lines).toEqual(["We lend tools.", "Nothing comes back."]);
  });
});

describe("talks of other shapes", () => {
  let clock = Date.parse("2026-12-24T11:00:00Z");
  const item = (out: boolean, turn: string, payload: Json): Item => {
    clock += 1000;
    return { out, type: String(payload.type), turn, payload, at: clock };
  };
  const question = (id: string, need: string) => ({
    id,
    type: "choose_one",
    question: "A neighbour keeps a drill for three weeks. What happens?",
    need_ids: [need],
    options: [{ id: "a", label: "A reminder" }],
  });
  const batch = (turn: string, id: string, cards: unknown[]) =>
    item(true, turn, { type: "question_batch", batch_id: id, groups: [{ id: "G1", cards }] });

  it("stands one card in a batch, no feature card and no look cards", () => {
    const story = new CompassStory("Tools");
    let state = emptyState();
    let seq = 0;
    const add = (items: Item[]) => {
      for (const e of story.tell(items, null)) {
        seq += 1;
        state = reduce(state, [{ ...e, seq } as StudioEvent]);
      }
    };
    add([item(false, "idea", { type: "user_message", text: "a long document" })]);
    add([batch("idea", "B1", [question("Q-1", "domain:N10")])]);
    expect(openBatch(state)?.look).toBeUndefined();
    add([
      item(false, "a.B1", {
        type: "batch_answer",
        batch_id: "B1",
        answers: [{ card_id: "Q-1", action: "answer", value: "a" }],
      }),
    ]);
    add([batch("a.B1", "B2", [question("Q-2", "domain:N11")])]);
    add([
      item(false, "a.B2", {
        type: "batch_answer",
        batch_id: "B2",
        answers: [{ card_id: "Q-2", action: "skip" }],
      }),
    ]);
    expect(state.soFar.map((r) => r.label)).toEqual(["A neighbour keeps a drill for…"]);
    expect(state.stillOpen.join()).not.toMatch(/N1\d/);
    expect(state.batches.every((b) => b.sentAt !== null)).toBe(true);
  });
});
