import { describe, expect, it } from "vitest";
import { reportOf } from "~/components/research/board";
import { bookStory, isBook } from "~/session/live/research-book";
import { type ResearchEvent, ResearchStory } from "~/session/live/research-story";
import { emptyState, reduce } from "~/session/reducer";

const find = (id: string, orders: string[], question = "") => ({
  id,
  fact: `what was found, ${id}`,
  page: "Q01",
  orders,
  question,
});

const book = {
  schema: "research.book.v1",
  features: [
    { number: "F01", name: "join and sign in", not_found: ["Z01"] },
    { number: "F02", name: "Nothing known", not_found: ["Z02", "Z03"] },
    { number: "F03", name: "Never asked about", not_found: [] },
  ],
  journeys: [{ number: "P01", name: "Getting in", not_found: [] }],
  screens: [
    {
      number: "S01",
      name: "First screen",
      not_found: [],
      against_user: [{ text: "Most apps ask for a phone number." }],
    },
  ],
  finds: [
    find("K01", ["F01", "S01"], "q1"),
    find("K02", ["F01"], "q1"),
    find("K03", ["P01"]),
    find("K04", ["L01"]),
  ],
  sources: [{ id: "Q01", url: "https://help.example/a", site: "www.help.example", published: "2026-10-01" }],
  offers: [
    { id: "E01", name: "a waiting list", why: { finds: ["K03"] }, seen_in: ["X01", "X02"], of: 3 },
    { id: "E02", name: "nothing behind it", why: { finds: [] } },
  ],
  counts: { searches: 40, pages: 9 },
};

describe("a research book", () => {
  const story = bookStory(book, 12);

  it("is known by its schema", () => {
    expect(isBook(book)).toBe(true);
    expect(isBook({ items: [] })).toBe(false);
  });

  it("makes a topic of each sheet it says something about, and one for the rest", () => {
    expect(story.topics.map((t) => [t.id, t.state, t.filled, t.needed])).toEqual([
      ["F01", "partly", 1, 2],
      ["F02", "not_found", 0, 2],
      ["P01", "covered", 1, 1],
      ["general", "covered", 1, 1],
    ]);
    expect(story.topics[0]?.label).toBe("Join and sign in");
  });

  it("puts each find under the first sheet it serves, with its page", () => {
    expect(story.facts.map((f) => [f.id, f.topicId])).toEqual([
      ["K01", "F01"],
      ["K02", "F01"],
      ["K03", "P01"],
      ["K04", "general"],
    ]);
    expect(story.facts[0]).toMatchObject({
      label: "What was found, K01",
      site: "help.example",
      url: "https://help.example/a",
      published: "2026-10-01",
      evidence: "one",
      state: "checked",
    });
  });

  it("says what similar apps add and where the web speaks against the Brief", () => {
    expect(story.result.ideas).toEqual([
      { id: "E01", kind: "feature", text: "A waiting list", factIds: ["K03"], seen: "2 of 3 apps" },
    ]);
    expect(story.result.conflicts).toEqual([{ id: "conflict-1", text: "Most apps ask for a phone number." }]);
    expect(story.result.seconds).toBe(12);
  });

  it("does not make a link of an address that is none", () => {
    const odd = bookStory({ ...book, sources: [{ id: "Q01", url: "javascript:alert(1)" }] }, 0);
    expect(odd.facts[0]).not.toHaveProperty("url");
  });

  it("takes the place of the steps the page showed while the run went on", () => {
    const event = (seq: number, type: string, detail = {}, topic = ""): ResearchEvent => ({
      seq,
      type,
      at: 5,
      topic,
      detail,
      counters: { searches_used: 3, targets_done: 0, targets_total: 1 },
    });
    const run = new ResearchStory();
    const told = [
      event(1, "run.started"),
      event(2, "plan.ready", { targets: [{ id: "orders", label: "Sorting", job: "book" }] }),
      event(3, "target.started", {}, "orders"),
      event(4, "run.finished", { elapsed_s: 9 }),
    ].flatMap((e) => run.tell(e, e.type === "run.finished" ? book : null));
    const { research } = reduce(
      emptyState(),
      told.map((e, i) => ({ ...e, seq: i + 1 })),
    );
    if (!research) throw new Error("no research in the state");
    expect(research.status).toBe("finished");
    expect(research.topics.map((t) => t.id)).toEqual(["F01", "F02", "P01", "general"]);
    expect(research.counts).toMatchObject({ searches: 40, pages: 9, facts: 4, topicsTotal: 4 });
    const report = reportOf(research);
    expect(report.shown).toBe(4);
    expect(report.nothing.map((t) => t.id)).toEqual(["F02"]);
  });
});
