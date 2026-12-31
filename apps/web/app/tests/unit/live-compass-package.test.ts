import { describe, expect, it } from "vitest";
import { isPicture } from "~/lib/pictures";
import { answersToSend, choicesOf, standing, withChoice, withOwnWords } from "~/session/answers";
import { type Asked, askedCard, recordOf, toCompass } from "~/session/live/compass-cards";
import { packageView } from "~/session/live/compass-package";
import { CompassStory, type Item } from "~/session/live/compass-story";
import type { Json } from "~/session/live/json";
import { touched } from "~/session/package";
import { emptyState, openBatch, reduce } from "~/session/reducer";
import type { Batch, ProjectState, StudioEvent } from "~/session/types";
import { questionCount } from "~/session/wording";
import saved from "./package-view.json";

const ask = (card: Json): Asked => {
  const asked = askedCard(card);
  if (!asked) throw new Error("no question");
  return asked;
};

const FEATURES: Json = {
  id: "Q-001",
  type: "features",
  question: "What is in the first version?",
  you_decide: { enabled: true },
  custom_input: { enabled: true },
  options: [
    { id: "a", label: "Add one", group: "Things", description: "With a picture", choice: "first" },
    { id: "b", label: "Share one", group: "Things", choice: "later" },
    { id: "c", label: "Sell one", group: "Money", choice: "no" },
  ],
};

const PALETTE = {
  name: "First",
  ground: "#FFFFFF",
  card: "#F4F4F4",
  text: "#111111",
  quiet_text: "#444444",
  main: "#224466",
  text_on_main: "#FFFFFF",
  second: "#DDEEFF",
  text_on_second: "#111111",
};
const colours = (names: string[]): Json => ({
  id: "Q-L2",
  type: "look",
  look_question: "colours",
  can_show_others: true,
  question: "Which colours?",
  sketch: { title: "Home", layout: "list", items: [{ title: "One" }], main_action: "Add", places: ["Home"] },
  options: names.map((name, i) => ({ id: `o${i}`, label: name, look: { palette: { ...PALETTE, name } } })),
});

describe("the feature card", () => {
  const asked = ask(FEATURES);

  it("keeps the groups, the lines under them and what is chosen beforehand", () => {
    expect(asked.card.type).toBe("features");
    expect(asked.card.options.map((o) => [o.group, o.choice])).toEqual([
      ["Things", "first"],
      ["Things", "later"],
      ["Money", "no"],
    ]);
  });

  it("always sends every line, with the person's own words beside them", () => {
    let answer = withChoice(asked.card, undefined, "c", "first");
    answer = withOwnWords(asked.card, answer, "Lend one too");
    const sent = toCompass(asked, answer);
    expect(sent).toEqual({
      action: "answer",
      value: { a: "first", b: "later", c: "first" },
      custom_text: "Lend one too",
    });
    // and reads it back from Compass's log
    expect(recordOf(asked, { ...sent }).answer).toEqual(answer);
    expect(recordOf(asked, { ...sent }).text).toContain("2 in the first version");
  });

  it("is sent as it is shown when nobody touched it, and left to us by 'Decide the rest'", () => {
    const batch: Batch = { id: "b", groups: [{ id: "g", title: "", cards: [asked.card] }] };
    expect(answersToSend(batch, {}, false)["Q-001"]).toEqual({
      kind: "choices",
      choices: choicesOf(asked.card, undefined),
    });
    expect(answersToSend(batch, {}, true)["Q-001"]).toEqual({ kind: "decide" });
    expect(standing(asked.card, undefined)?.kind).toBe("choices");
    expect(toCompass(asked, { kind: "decide" })).toMatchObject({ action: "you_decide", value: null });
  });
});

describe("the look cards", () => {
  it("carry what each option is drawn with, on the person's own screen", () => {
    const { card } = ask(colours(["First", "Second"]));
    expect(card).toMatchObject({ type: "look", lookQuestion: "colours", canShowOthers: true });
    expect(card.sketch).toMatchObject({ title: "Home", layout: "list", mainAction: "Add" });
    expect(card.options[0]?.drawing?.palette).toMatchObject({ name: "First", main: "#224466" });
  });

  it("drop a colour that is none, rather than draw with it", () => {
    const card = colours(["First"]);
    (card.options as Json[])[0] = { id: "o0", label: "x", look: { palette: { ...PALETTE, main: "url(x)" } } };
    expect(ask(card).card.options[0]?.drawing).toBeUndefined();
  });

  it("are answered like any pick, and the liked app can be passed over", () => {
    expect(toCompass(ask(colours(["First"])), { kind: "picks", ids: ["o0"] })).toMatchObject({ value: "o0" });
    const liked = ask({
      id: "Q-L4",
      type: "open_prompt",
      look_question: "liked_app",
      question: "One you like?",
    });
    expect(liked.card.allowSkip).toBe(true);
    expect(toCompass(liked, undefined).action).toBe("skip");
  });
});

/** The story told step by step, folded as the page folds it. */
function page() {
  const story = new CompassStory("x");
  let state: ProjectState = emptyState();
  let n = 0;
  const add = (events: ReturnType<CompassStory["tell"]>) => {
    state = reduce(
      state,
      events.map((e) => ({ ...e, seq: ++n }) as StudioEvent),
    );
  };
  const did = (turn: string, payload: Json): Item => ({
    out: false,
    type: String(payload.type),
    turn,
    payload,
    at: n,
  });
  const out = (turn: string, payload: Json): Item => ({ ...did(turn, payload), out: true });
  return { story, add, did, out, state: () => state };
}
const batch = (cards: Json[]): Json => ({
  type: "question_batch",
  batch_id: "BAT-9",
  progress: { target: 7 },
  groups: [{ title: "The look", cards }],
});

describe("show me others", () => {
  it("asks for them, and the new options take the old card's place", () => {
    const p = page();
    p.add(p.story.tell([p.did("t1", { type: "user_message", text: "idea" })], null));
    p.add(p.story.tell([p.out("t1", batch([colours(["First", "Second"])]))], null));
    const event = p.story.eventOf({ type: "other_looks", cardId: "Q-L2" }, {});
    expect(event).toEqual({ event: { type: "card_others", card_id: "Q-L2" } });
    const others = colours(["Third", "Fourth"]);
    p.add(p.story.tell([p.did("t2", { type: "card_others", card_id: "Q-L2" })], null));
    p.add(p.story.tell([p.out("t2", { type: "card", card: others })], null));
    const open = openBatch(p.state());
    expect(open?.groups[0]?.cards[0]?.options.map((o) => o.label)).toEqual(["Third", "Fourth"]);
    expect(p.state().batches).toHaveLength(1);
    // the look is not counted among the questions, and has no promised number
    expect(p.state().progress.about).toBeNull();
  });
});

describe("how far one is", () => {
  it("never promises more than 8", () => {
    expect(questionCount(2, 7)).toBe("Question 2 of about 7");
    expect(questionCount(2, 9)).toBe("Question 2");
  });
});

describe("the approval page", () => {
  it("is read from Compass's answer, in its order", () => {
    const view = packageView(saved);
    expect(view?.summary[0]?.target).toBe("app.sentence");
    expect(view?.pleaseCheck[0]).toMatchObject({ target: "C01", proposal: "a" });
    expect(view?.groups.length).toBeGreaterThan(2);
    expect(view?.assumed.every((l) => l.action === "assumed")).toBe(true);
    expect(view?.look.palette?.main).toBe("#1D4E89");
    expect(view?.look.choices.find((c) => c.target === "colours")?.strength).toBe("rule");
    expect(view?.screens).toBe(14);
  });

  it("is not there when Compass has none", () => {
    expect(packageView({ ready: false })).toBeNull();
    expect(packageView({})).toBeNull();
    // an older conversation may answer with something else altogether
    expect(packageView({ version: 3, sections: [] })).toBeNull();
  });

  it("is sent one touch at a time", () => {
    const event = new CompassStory("x").eventOf(
      { type: "package_change", action: "change_line", target: "app.name", text: " Shelf " },
      {},
    );
    expect(event).toEqual({
      event: { type: "package_action", action: "change_line", target: "app.name", value: "", text: "Shelf" },
    });
  });

  it("follows a touch in an example", () => {
    const view = packageView(saved);
    if (!view) throw new Error("no page");
    const later = touched(view, { action: "set_feature", target: "F01", value: "later" });
    expect(later.groups.flatMap((g) => g.features).find((f) => f.target === "F01")?.choice).toBe("later");
    const back = touched(view, { action: "set_feature", target: "N01", value: "first" });
    expect(back.leftOut.map((n) => n.target)).not.toContain("N01");
    const answered = touched(view, { action: "answer_check", target: "C01", value: "b" });
    expect(answered.pleaseCheck[0]?.answer).toBe("b");
  });
});

describe("pictures", () => {
  it("are told apart from documents, which stay possible", () => {
    expect(isPicture({ name: "a.JPG" })).toBe(true);
    expect(isPicture({ name: "scan", type: "image/png" })).toBe(true);
    expect(isPicture({ name: "menu.pdf", type: "application/pdf" })).toBe(false);
  });
});

describe("what the package gained", () => {
  it("says which parts no model wrote and offers to write them again", () => {
    const view = packageView({
      ...saved,
      basic_note: "Some parts are basic: the screens.",
      redo_label: "Write them again",
    });
    expect(view?.basicNote).toBe("Some parts are basic: the screens.");
    expect(view?.redoLabel).toBe("Write them again");
    expect(packageView(saved)?.basicNote).toBeUndefined();
  });

  it("keeps the colours for what happened, and still takes a palette without them", () => {
    const palette = saved.look.palette;
    const view = packageView({
      ...saved,
      look: { ...saved.look, palette: { ...palette, success: "#1E7F4F", error: "not a colour" } },
    });
    expect(view?.look.palette?.success).toBe("#1E7F4F");
    expect(view?.look.palette?.error).toBeUndefined();
    expect(packageView(saved)?.look.palette?.ground).toBe(palette.ground);
  });
});
