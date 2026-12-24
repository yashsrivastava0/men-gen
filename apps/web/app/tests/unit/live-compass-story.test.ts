import { describe, expect, it } from "vitest";
import { briefDoc } from "~/session/live/compass-brief";
import { CompassStory, type Item, itemOf } from "~/session/live/compass-story";
import { type Json, object, rows } from "~/session/live/json";
import { emptyState, openBatch, reduce } from "~/session/reducer";
import type { BriefDoc, ProjectState, StudioCommand, StudioEvent } from "~/session/types";
import { saved } from "./live-compass-saved";

/*
 * Conversations the real Compass had (practice mode), told again and folded into the state of a project by the
 * site's own reducer: what counts is what a person would see.
 */

const log = (name: string): Item[] => rows(saved(name).items).map(itemOf);
const small = () => log("small-bakery/history-approved");
const busy = () => log("busy-and-decide-rest/busy-history");
const docOf = (brief: string, view: string): BriefDoc => {
  const doc = briefDoc(saved(brief), saved(view), "Bakery orders");
  if (!doc) throw new Error("no Brief");
  return doc;
};
const version9 = () => docOf("small-bakery/06-brief", "small-bakery/07-view");
const version11 = () => docOf("small-bakery/brief-approved", "small-bakery/view-approved");

/** Plays parts of a log one after the other, as they would come in. */
class Page {
  state: ProjectState = emptyState();
  told: StudioEvent[] = [];
  constructor(readonly story = new CompassStory("Bakery orders")) {}
  add(events: ReturnType<CompassStory["tell"]>) {
    const more = events.map((e, i) => ({ ...e, seq: this.told.length + i + 1 }) as StudioEvent);
    this.told.push(...more);
    this.state = reduce(this.state, more);
    return more.map((e) => e.type);
  }
  tell(items: Item[], doc: BriefDoc | null = null) {
    return this.add(this.story.tell(items, doc));
  }
  /** What stands in the conversation, in short. */
  get chat() {
    return this.state.chat.map((c) => ("text" in c ? `${c.from}: ${c.text}` : c.kind));
  }
}
const until = (items: Item[], turn: string) =>
  items.slice(
    0,
    items.findIndex((i) => i.turn === turn),
  );
const turnOf = (items: Item[], turn: string) => items.filter((i) => i.turn === turn);

let clock = Date.parse("2026-12-23T12:40:00Z");
const did = (turn: string, payload: Json): Item => {
  clock += 1000;
  return { out: false, type: String(payload.type), turn, payload, at: clock };
};
const answers = (turn: string, ...payloads: Json[]): Item[] =>
  payloads.map((payload) => ({ ...did(turn, payload), out: true }));
/** The page sends a command: what goes to Compass, and what the person sees at once. */
const sent = (page: Page, command: StudioCommand, turn = "me", raw: unknown = {}) => {
  const event = page.story.eventOf(command, raw);
  if (!event || typeof event === "string") throw new Error(`not sent: ${event}`);
  page.add(page.story.begin(did(turn, event.event)));
  return event;
};

describe("the interview", () => {
  it("begins with the size, reads the idea, and waits for its questions", () => {
    const page = new Page();
    const items = small();
    page.tell(until(items, items.find((i) => i.type === "question_batch")?.turn ?? ""));
    expect(page.state).toMatchObject({ size: "small", about: 7, work: { kind: "reading_idea" } });
    expect(page.state.understood?.unclear).toEqual(["Kind of app", "Who it is for", "Languages"]);
    expect(page.state.stillOpen).toEqual(["Kind of app", "Who it is for", "Languages"]);
    expect(openBatch(page.state)).toBeNull();
    // Compass's welcome and its remarks for its own page are not here, and the idea is not said twice
    expect(page.chat).toEqual(["size", "understood"]);
  });

  it("asks in groups, and never says '8 of about 7'", () => {
    const page = new Page();
    page.tell(until(small(), "p1-stale"));
    const asked = page.told.flatMap((e) => (e.type === "questions.asked" ? [e] : []));
    expect(
      asked.map((e) => [e.batch.id, e.batch.closing ?? false, e.progress.answered, e.progress.about]),
    ).toEqual([
      ["BAT-001", false, 0, 7],
      ["BAT-002", false, 3, 7],
      ["BAT-003", false, 6, 7],
      ["BAT-004", false, 7, null],
      ["BAT-006", true, 8, null],
    ]);
    expect(page.state.soFar.map((r) => r.label)).toEqual([
      "Your idea in one line",
      "Kind of app",
      "Languages",
      "Apps needed",
      "Roles",
      "Features",
      "What must be in the first version",
    ]);
    expect(page.state.stillOpen).toEqual(["Who it is for"]);
  });

  it("sends a group once, a blank one as a skip, and shows it without waiting for Compass", () => {
    const page = new Page();
    page.tell(until(small(), "p1-a1"));
    const command: StudioCommand = {
      type: "send_answers",
      batchId: "BAT-001",
      answers: {
        "Q-002": { kind: "picks", ids: ["A"] },
        "Q-003": { kind: "skip" },
        "Q-004": { kind: "decide" },
      },
    };
    const { id, event } = sent(page, command, "a.BAT-001");
    expect(id).toBe("a.BAT-001");
    expect(event).toEqual({
      type: "batch_answer",
      batch_id: "BAT-001",
      decide_rest: false,
      answers: [
        { card_id: "Q-002", action: "answer", value: "A", custom_text: null },
        { card_id: "Q-003", action: "skip", value: null, custom_text: null },
        { card_id: "Q-004", action: "you_decide", value: null, custom_text: null },
      ],
    });
    expect(page.state.work?.kind).toBe("planning_questions");
    expect(openBatch(page.state)).toBeNull();
    // the same comes back in Compass's log: nothing happens a second time
    const before = page.told.length;
    page.tell([did("a.BAT-001", event)]);
    expect(page.told).toHaveLength(before);
    expect(page.story.eventOf(command, {})).toBe("These answers were sent already.");
  });

  it("leaves the blank ones out when we decide the rest, and hands over to the Brief", () => {
    const page = new Page();
    page.tell(until(small(), "p1-a1"));
    const { event } = sent(page, {
      type: "send_answers",
      batchId: "BAT-001",
      answers: {
        "Q-002": { kind: "picks", ids: ["A"] },
        "Q-003": { kind: "decide" },
        "Q-004": { kind: "decide" },
      },
      decideRest: true,
    });
    expect(event).toMatchObject({ decide_rest: true, answers: [{ card_id: "Q-002" }] });
    expect(rows(event.answers)).toHaveLength(1);
    expect(page.state).toMatchObject({ step: "brief", work: { kind: "writing_brief" } });
    expect(page.state.answers["Q-003"]).toMatchObject({ assumed: true });
    expect(page.state.soFar.find((r) => r.label === "Who it is for")?.value).toBe("Ours to choose");
  });

  it("answers a message, also when there is nothing to say", () => {
    const page = new Page();
    page.tell(until(busy(), "x-5-1798028988747"));
    expect(page.chat).toEqual([
      "size",
      "mobigen: This sounds like a bigger app than the Small plan is meant for. Medium asks a few more questions and drafts a fuller plan of screens.",
      "understood",
      "you: Please also support Marathi",
      "mobigen: Noted. Languages: Marathi.",
      "you: What does this app cost?",
      expect.stringContaining("mobigen: We do not quote price or time here."),
    ]);
    // the size is counted now: the notice is said, and no button to change it is offered
    expect(page.state.chat[1]).toMatchObject({ kind: "notice" });
    expect(page.state.chat[1]).not.toHaveProperty("command");
    // the batch that was open is still the same one
    expect(page.told.filter((e) => e.type === "questions.asked")).toHaveLength(1);
    const { event } = sent(page, { type: "say", text: "Make it warm", about: "Kind of app" }, "m1");
    expect(event).toEqual({ type: "user_message", text: "About “Kind of app”: Make it warm" });
    expect(page.state.chat.at(-1)).toMatchObject({ from: "you", text: "Make it warm", about: "Kind of app" });
    page.add(page.story.over("m1", clock));
    expect(page.chat.at(-1)).toBe("mobigen: I read it. My questions stay the same.");
    expect(page.state.work).toBeNull();
  });

  it("puts other questions in the place of the ones that were open", () => {
    const page = new Page();
    const items = small();
    page.tell(until(items, "p1-a1"));
    const next = items.find((i) => i.payload.batch_id === "BAT-002" && i.out)?.payload ?? {};
    page.tell([did("m1", { type: "user_message", text: "It is for Lisbon too" }), ...answers("m1", next)]);
    expect(page.state.batches).toHaveLength(1);
    expect(openBatch(page.state)?.groups.flatMap((g) => g.cards.map((c) => c.id))).toEqual([
      "Q-005",
      "Q-006",
      "Q-007",
    ]);
    const { event } = sent(page, { type: "send_answers", batchId: "BAT-001", answers: {} });
    expect(event.batch_id).toBe("BAT-002");
  });

  it("asks one more question by itself, and hears it in other words", () => {
    const page = new Page();
    page.tell(until(small(), "p1-a1"));
    const card = { id: "Q-050", type: "open_prompt", question: "Which days?", slots: ["domain:days"] };
    const known = object(
      page.told.length && rows(small().find((i) => i.type === "question_batch")?.payload.groups)[0],
    );
    const reworded = { ...rows(known.cards)[0], question: "What is it?" };
    page.tell([
      did("m1", { type: "user_message", text: "Hm?" }),
      ...answers("m1", { type: "card", card: reworded }, { type: "card", card }),
    ]);
    expect(page.state.batches[0]?.groups[0]?.cards[0]?.question).toBe("What is it?");
    expect(page.state.batches[1]).toMatchObject({ id: "card.Q-050", groups: [{ title: "Days" }] });
    const send = (kind: "text" | "skip" | "decide") =>
      page.story.eventOf(
        {
          type: "send_answers",
          batchId: "card.Q-050",
          answers: { "Q-050": { kind, text: "Mondays" } as never },
        },
        {},
      );
    expect(send("text")).toEqual({
      id: "a.card.Q-050",
      event: { type: "card_answer", card_id: "Q-050", value: "Mondays", custom_text: null },
    });
    expect(send("skip")).toMatchObject({ event: { type: "card_skip", card_id: "Q-050" } });
    expect(send("decide")).toMatchObject({ event: { type: "card_you_decide", card_id: "Q-050" } });
    page.tell([did("m2", { type: "card_skip", card_id: "Q-050" })]);
    expect(page.state.answers["Q-050"]?.text).toBe("Skipped");
  });

  it("corrects what we understood, and takes it back when Compass could not", () => {
    const page = new Page();
    page.tell(until(busy(), "x-3-1798028985945"));
    const { event } = sent(page, { type: "correct", id: "idea.category", value: "A yoga studio" }, "c1");
    expect(event).toEqual({ type: "brief_edit", item_id: "idea.category", value: "A yoga studio" });
    const value = () => page.state.understood?.items.find((i) => i.id === "idea.category");
    expect(value()).toMatchObject({ value: "A yoga studio", source: "you" });
    // nothing here belongs to a Brief that is not written yet
    page.tell([
      did("c1", event),
      ...answers("c1", { type: "brief_patch", to_version: 3, summary: "Updated: x", undoable: true }),
    ]);
    expect(page.state).toMatchObject({ step: "questions", versions: [] });
    sent(page, { type: "correct", id: "idea.category", value: "???" }, "c2");
    page.tell(answers("c2", { type: "notice", code: "change_failed", text: "I did not change anything." }));
    expect(value()?.value).toBe("A yoga studio");
    // a list of roles goes as a sentence, and is still a correction and not a remark
    const roles = sent(page, { type: "correct", id: "roles.list", value: "members and teachers" }, "c3");
    expect(roles.event).toEqual({ type: "user_message", text: "Roles: members and teachers" });
    expect(page.state.soFar.find((r) => r.id === "roles.list")?.value).toBe("members and teachers");
    expect(page.chat.filter((c) => c.startsWith("you:"))).toEqual([]);
  });

  it("changes an answer, but does not take one back", () => {
    const page = new Page();
    page.tell(until(small(), "p1-a2"));
    const change = (answer: object) =>
      page.story.eventOf({ type: "change_answer", cardId: "Q-002", answer: answer as never }, {});
    expect(change({ kind: "picks", ids: ["B"] })).toEqual({
      event: { type: "answer_edit", card_id: "Q-002", value: "B", custom_text: null },
    });
    expect(change({ kind: "decide" })).toMatchObject({ event: { value: "A" } });
    expect(change({ kind: "skip" })).toBe("Please say what should stand there instead.");
    page.tell([did("e1", { type: "answer_edit", card_id: "Q-002", value: "B", custom_text: null })]);
    expect(page.state.answers["Q-002"]?.text).toBe("[mock] People book a time or a place");
    expect(page.state.work).toBeNull();
  });
});

describe("the Brief", () => {
  const ready = () => {
    const page = new Page();
    const items = until(small(), "p1-stale");
    expect(page.story.wants(items)).toBe(9);
    page.tell(items, version9());
    return page;
  };

  it("is there when Compass says so, with the document of that version", () => {
    const page = ready();
    expect(page.state).toMatchObject({ step: "brief", work: null, brief: { version: 9 } });
    expect(page.state.versions).toHaveLength(1);
    expect(page.chat.at(-1)).toBe("handover");
    // the same version again is no news
    expect(page.story.wants(turnOf(small(), "p1-a5"))).toBeNull();
  });

  it("asks only for the newest version; of the others it is enough that they were there", () => {
    const page = new Page();
    const items = small();
    expect(page.story.wants(items)).toBe(11);
    page.tell(items, version11());
    expect(page.state.versions.map((v) => v.version)).toEqual([9, 10, 11]);
    expect(page.state).toMatchObject({ step: "brief", brief: { version: 11 }, refused: null });
    expect(page.state.approvals.brief).toMatchObject({ version: 11, hash: version11().hash, by: "You" });
    // approved is approved: nothing goes to Compass any more
    expect(page.story.eventOf({ type: "say", text: "One more thing" }, {})).toBeNull();
  });

  it("changes line by line, one after the other", () => {
    const page = ready();
    const raw = saved("small-bakery/06-brief");
    const row = sent(
      page,
      { type: "edit_row", rowId: "experience.locales", value: "Hindi, English" },
      "e1",
      raw,
    );
    expect(row.event).toEqual({
      type: "brief_edit",
      item_id: "experience.locales",
      value: ["Hindi", "English"],
    });
    sent(page, { type: "decide_assumption", id: "ASM-001", decision: "keep" }, "k1", raw);
    const own = sent(
      page,
      { type: "decide_assumption", id: "ASM-002", decision: "change", value: "Lisbon" },
      "k2",
      raw,
    );
    expect(own.event).toMatchObject({ decision: "change", value: "Lisbon" });
    expect(page.state.work?.kind).toBe("updating_brief");
    expect(page.told.filter((e) => e.type === "work.started" && e.work === "updating_brief")).toHaveLength(1);

    // the first one is done; the two decisions are still on their way and stay as the person made them
    const doc = { ...version9(), version: 10, hash: "b".repeat(64) };
    const patch = { type: "brief_patch", to_version: 10, summary: "Updated: x", undoable: true };
    page.tell(
      [
        did("e1", row.event),
        ...answers("e1", patch, { type: "brief_ready", version: 10, brief_hash: doc.hash }),
      ],
      doc,
    );
    expect(page.state.brief?.assumptions.slice(0, 2).map((a) => [a.decision, a.value])).toEqual([
      ["keep", undefined],
      ["change", "Lisbon"],
    ]);
    expect(page.state.work?.kind).toBe("updating_brief");
    expect(page.story.waiting).toEqual(["k1", "k2"]);
  });

  it("takes a change back only when there is one", () => {
    const page = ready();
    expect(page.story.eventOf({ type: "undo" }, {})).toBe("There is nothing more to take back.");
    const patch = (to: number, undoable: boolean) => ({
      type: "brief_patch",
      to_version: to,
      summary: "S",
      undoable,
    });
    page.tell([
      did("e1", { type: "brief_edit", item_id: "idea.summary", value: "x" }),
      ...answers("e1", patch(10, true)),
    ]);
    expect(page.story.eventOf({ type: "undo" }, {})).toEqual({ event: { type: "command", name: "undo" } });
    page.tell([did("u1", { type: "command", name: "undo" }), ...answers("u1", patch(11, false))]);
    expect(page.state.versions.at(-1)?.summary).toBe("Undone.");
    expect(page.story.eventOf({ type: "undo" }, {})).toBeTypeOf("string");

    // the same, typed in the conversation
    page.tell([
      did("m2", { type: "user_message", text: "Please add a waiting list" }),
      ...answers("m2", patch(12, true)),
      did("m3", { type: "user_message", text: "undo" }),
      ...answers("m3", patch(13, false)),
    ]);
    expect(page.state.versions.at(-1)?.summary).toBe("Undone.");
    expect(page.story.eventOf({ type: "undo" }, {})).toBeTypeOf("string");
  });

  it("follows the conversation, and says when nothing changed", () => {
    const page = new Page();
    page.tell(busy());
    const versions = page.state.versions.map((v) => v.version);
    expect(versions).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(page.chat).toContain("mobigen: Updated. Your Brief follows your message.");
    expect(page.chat.at(-1)).toBe("mobigen: I read it. Nothing in your Brief changes.");
    expect(page.chat.join("\n")).not.toMatch(/See the list on the right|Updated: |Undone: /);
    expect(page.state.sources).toEqual([
      { id: "x-16-1798028999747", kind: "link", name: "example.com/studio", state: "failed" },
    ]);
  });

  it("names a file as the person did", () => {
    const page = new Page(new CompassStory("Bakery orders", ["menu.pdf"]));
    page.tell([
      ...until(small(), "p1-a1"),
      did("evt_1", { type: "upload_added", source_id: "pending" }),
      ...answers(
        "evt_1",
        { type: "assistant_message", text: "I read menu.pdf: cakes." },
        { type: "notice", code: "picked_up" },
      ),
      did("evt_2", { type: "upload_added", source_id: "pending" }),
    ]);
    expect(page.state.sources.map((s) => [s.name, s.state])).toEqual([
      ["menu.pdf", "read"],
      ["Your file", "reading"],
    ]);
  });
});

describe("the approval", () => {
  const page9 = () => {
    const page = new Page();
    page.tell(until(small(), "p1-stale"), version9());
    return page;
  };

  it("is only ever told by Compass", () => {
    const page = page9();
    const approve = did("ok", { type: "approve_all", version: 9, brief_hash: version9().hash });
    expect(page.tell([approve])).toEqual([]);
    expect(page.state.approvals.brief).toBeUndefined();
    const yes = { type: "brief_approved", version: 10, brief_hash: "c".repeat(64) };
    page.tell(answers("ok", { type: "brief_ready", version: 10, brief_hash: "c".repeat(64) }, yes));
    expect(page.state.approvals.brief).toMatchObject({ version: 10, hash: "c".repeat(64) });
  });

  it("of an old version is refused, with the version to look at", () => {
    const page = page9();
    page.tell(turnOf(small(), "p1-stale"));
    expect(page.state.refused).toBeNull();
    page.add(page.story.over("p1-stale", clock));
    expect(page.state.refused).toMatchObject({ gate: "brief", reason: "old_version" });
    expect(page.state.refused?.text).toContain("version 9");
  });

  it("asks once more when accepting changed something else", () => {
    const page = page9();
    page.tell(turnOf(small(), "p1-ok"));
    expect(page.state.approvals.brief).toBeUndefined();
    expect(page.state.refused).toMatchObject({ reason: "not_ready" });
    expect(page.state.refused?.text).toContain("version 10");
  });

  it("says that something is missing, when something is", () => {
    const page = new Page();
    const doc = { ...version9(), blockers: ["Still needed: Country and city."] };
    page.tell(until(small(), "p1-stale"), doc);
    page.tell([
      did("ok", { type: "approve_all", version: 9, brief_hash: doc.hash }),
      ...answers("ok", { type: "brief_ready", version: 9, brief_hash: doc.hash, approvable: false }),
    ]);
    expect(page.state.refused?.reason).toBe("blocked");
  });
});

describe("when something goes wrong", () => {
  it("in Compass: the work failed, and the same goes out again under a new name", () => {
    const page = new Page();
    page.tell(until(small(), "p1-a2"));
    const batch = turnOf(small(), "p1-a2")[0] as Item;
    page.tell([batch, ...answers("p1-a2", { type: "error", code: "turn_failed", message: "Oops" })]);
    expect(page.state.failure).toMatchObject({
      work: "planning_questions",
      code: "turn_failed",
      retry: true,
    });
    expect(page.story.failed).toEqual({ turn: "p1-a2", sent: batch.payload });
    const chat = page.state.chat.length;
    page.tell([{ ...batch, turn: "p1-a2.r1" }]);
    expect(page.state).toMatchObject({ failure: null, work: { kind: "planning_questions" } });
    expect(page.story.failed).toBeNull();
    page.tell(
      turnOf(small(), "p1-a2")
        .slice(1)
        .map((i) => ({ ...i, turn: "p1-a2.r1" })),
    );
    expect(page.state.work).toBeNull();
    expect(openBatch(page.state)?.id).toBe("BAT-003");
    expect(page.state.chat).toHaveLength(chat);
  });

  it("while it prepares the first questions: it is the idea that is read again", () => {
    const page = new Page();
    const items = small();
    const inside = items.find((i) => i.type === "question_batch")?.turn ?? "";
    page.tell(until(items, inside));
    page.tell([
      did(inside, { type: "command", name: "prepare_questions" }),
      ...answers(inside, { type: "error", code: "turn_failed" }),
    ]);
    expect(page.state.failure?.work).toBe("reading_idea");
    expect(page.story.failed?.turn).toBe("p1-idea");
    expect(page.story.working).toBe(false);
  });

  it("on the way: the words of the connection, once", () => {
    const page = new Page();
    page.tell(until(small(), "p1-a1"));
    sent(page, { type: "say", text: "Hello?" }, "m1");
    const why = { code: "offline", text: "The connection was lost.", retry: true };
    page.add(page.story.fail("m1", clock, why));
    expect(page.state.failure).toEqual({ work: "replying", ...why });
    expect(page.story.fail("m1", clock, why)).toEqual([]);
    expect(page.story.fail("nobody", clock, why)).toEqual([]);
  });

  it("nothing strange in the log can break the page", () => {
    const page = new Page();
    const odd = [null, 7, {}, { direction: "out" }, { direction: "in", event_id: "x", type: "brief_edit" }];
    const strange = [
      "playback",
      "question_batch",
      "card",
      "notice",
      "brief_patch",
      "brief_ready",
      "brief_approved",
    ];
    expect(() =>
      page.tell([
        ...odd.map(itemOf),
        did("z", { type: "approve_all" }),
        ...strange.flatMap((type) => answers("z", { type })),
        did("y", { type: "batch_answer", batch_id: "BAT-404" }),
      ]),
    ).not.toThrow();
    expect(page.state.approvals).toEqual({});
  });
});
