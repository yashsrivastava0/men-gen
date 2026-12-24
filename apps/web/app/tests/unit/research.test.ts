import { describe, expect, it } from "vitest";
import {
  answered,
  beforeTopics,
  byTopic,
  changesBehind,
  leadOf,
  lookOf,
  oldYear,
  outcomeOf,
  reportOf,
  sameFindings,
  siteName,
  tally,
  topicsNow,
} from "~/components/research/board";
import { loadRecording } from "~/demo/recordings";
import type { Fact, ProjectState, ResearchChange, ResearchResult, Topic, TopicState } from "~/session/types";

const topic = (id: string, state: TopicState, filled = 0, needed = 1): Topic => ({
  id,
  label: `Topic ${id}`,
  state,
  filled,
  needed,
});
const fact = (id: string, topicId: string, state: Fact["state"] = "checked"): Fact => ({
  id,
  topicId,
  label: `Fact ${id}`,
  evidence: "one",
  state,
});
const change = (id: string, factIds: string[], more: Partial<ResearchChange> = {}): ResearchChange => ({
  id,
  kind: "rule",
  text: `Change ${id}`,
  why: "Because.",
  factIds,
  suggested: "add",
  ...more,
});
const resultOf = (...changes: ResearchChange[]): ResearchResult => ({
  changes,
  conflicts: [],
  gaps: [],
  seconds: 10,
});

describe("the board while it runs", () => {
  it("keeps every topic in its place, also those without a finding", () => {
    const topics = [topic("a", "covered"), topic("b", "waiting"), topic("c", "checking")];
    const facts = [fact("1", "c", "checking"), fact("2", "a"), fact("3", "a", "set_aside")];
    const board = byTopic({ topics, facts });
    expect(board.map((t) => t.topic.id)).toEqual(["a", "b", "c"]);
    expect(board.map((t) => t.facts.map((f) => f.id))).toEqual([["2"], [], ["1"]]);
  });

  it("checks nothing while the work stands still", () => {
    const topics = [topic("a", "covered"), topic("b", "checking"), topic("c", "waiting")];
    expect(topicsNow(topics, true)).toBe(topics);
    expect(topicsNow(topics, false).map((t) => t.state)).toEqual(["covered", "waiting", "waiting"]);
  });

  it("says why there is no topic yet", () => {
    const none = { work: null, failure: null, plan: null };
    const work = (kind: "researching" | "planning", stopped = false) => ({
      ...none,
      work: { kind, since: 0, usual: [1, 2] as [number, number], stopped } as unknown as ProjectState["work"],
    });
    expect(beforeTopics(work("researching"))).toBe("choosing");
    expect(beforeTopics(work("researching", true))).toBe("not_begun");
    expect(beforeTopics(none)).toBe("not_begun");
    expect(beforeTopics(work("planning"))).toBe("left_out");
  });

  it("fills a topic's piece as far as it is answered, and never more", () => {
    expect(answered(topic("a", "covered", 0, 3))).toBe(1);
    expect(answered(topic("a", "partly", 1, 4))).toBe(0.25);
    expect(answered(topic("a", "checking", 5, 4))).toBe(1);
    expect(answered(topic("a", "checking", 0, 0))).toBe(0);
    expect(answered(topic("a", "not_found", 1, 2))).toBe(0);
    expect(answered(topic("a", "dropped", 1, 2))).toBe(0);
  });

  it("counts the states there are, the answered ones first", () => {
    const topics = [topic("a", "waiting"), topic("b", "covered"), topic("c", "waiting")];
    expect(tally(topics)).toEqual([
      { state: "covered", topics: 1 },
      { state: "waiting", topics: 2 },
    ]);
  });

  it("draws a topic again only when something happened in it", () => {
    const [a, b] = [topic("a", "checking"), topic("b", "waiting")];
    const facts = [fact("1", "a")];
    const [oldA, oldB] = byTopic({ topics: [a, b], facts });
    const [newA, newB] = byTopic({ topics: [a, b], facts: [...facts, fact("2", "a")] });
    if (!oldA || !oldB || !newA || !newB) throw new Error("a topic is missing");
    expect(sameFindings(oldA, newA)).toBe(false);
    expect(sameFindings(oldB, newB)).toBe(true);
    expect(sameFindings(oldB, { ...newB, topic: { ...b, state: "checking" } })).toBe(false);
  });
});

describe("the report", () => {
  it("puts every topic in exactly one place", () => {
    const topics = [
      topic("read", "covered", 1),
      topic("also", "covered", 1),
      topic("some", "partly", 1, 2),
      topic("none", "not_found"),
      topic("left", "dropped"),
    ];
    const facts = [fact("1", "read"), fact("2", "left", "set_aside"), fact("3", "none", "checking")];
    const report = reportOf({ topics, facts, result: resultOf(), status: "finished" });
    expect(report.read.map((t) => t.topic.id)).toEqual(["read"]);
    expect(report.also.map((t) => t.id)).toEqual(["also", "some"]);
    expect(report.nothing.map((t) => t.id)).toEqual(["none"]);
    expect(report.dropped.map((t) => t.id)).toEqual(["left"]);
    expect(report).toMatchObject({ setAside: 1, shown: 1 });
  });

  it("does not call a topic answered that was cut short", () => {
    const topics = [topic("some", "partly", 1, 2), topic("left", "dropped")];
    const report = reportOf({ topics, facts: [], result: resultOf(), status: "partial" });
    expect(report.also).toEqual([]);
    expect(report.dropped.map((t) => t.id)).toEqual(["some", "left"]);
  });

  it("starts a topic with the findings that change something", () => {
    const facts = [fact("1", "a"), fact("2", "a"), fact("3", "a")];
    const result = resultOf(change("x", ["3"]));
    const [part] = reportOf({ topics: [topic("a", "covered")], facts, result, status: "finished" }).read;
    expect(part?.facts.map((f) => f.id)).toEqual(["3", "1", "2"]);
  });

  it("says how much of what we found is on the page", () => {
    const counts = { searches: 1, pages: 2, facts: 2, topicsDone: 1, topicsTotal: 1 };
    const all = { topics: [topic("a", "covered")], startedAt: 0, now: null, counts, result: resultOf() };
    const of = (facts: Fact[], status: "running" | "finished" | "partial" = "finished") =>
      leadOf({ ...all, facts, status });
    expect(of([], "running")).toContain("We are checking 1 topic on the web");
    expect(of([fact("1", "a"), fact("2", "a")])).toMatch(/Everything we found is below\.$/);
    expect(of([fact("1", "a")])).toMatch(/The one fact that matters most for your app is below\.$/);
    // answered, and nothing stood out: there is no "below"
    expect(of([])).toBe("What the web says about apps like yours.");
    expect(of([], "partial")).toMatch(/^You stopped early\./);
    const nothing = { ...all, topics: [topic("a", "not_found")], facts: [] };
    expect(leadOf({ ...nothing, status: "finished" })).toMatch(/found nothing we can rely on\.$/);
    expect(leadOf({ ...nothing, status: "partial" })).toMatch(/^You stopped before/);
    // a problem in the middle: nothing is being checked now
    expect(leadOf({ ...all, facts: [], status: "running" }, false)).toMatch(/^We were checking 1 topic/);
  });

  it("numbers the suggestions the way the list does", () => {
    const behind = changesBehind([change("x", ["1", "2", "2"]), change("y", ["2"])]);
    expect(behind.get("1")?.map((c) => c.n)).toEqual([1]);
    expect(behind.get("2")?.map((c) => c.n)).toEqual([1, 2]);
    expect(behind.get("3")).toBeUndefined();
  });

  it("follows our suggestion until the person decides", () => {
    expect(outcomeOf(change("x", [], { suggested: "leave" }))).toBe("leave");
    expect(outcomeOf(change("x", [], { suggested: "leave", decision: "add" }))).toBe("add");
  });

  it("finds every finding behind a suggestion of a real run", async () => {
    const { research } = await loadRecording("produce-market");
    const report = reportOf({ ...research, status: "finished" });
    const shown = new Set(report.read.flatMap((t) => t.facts.map((f) => f.id)));
    const wanted = research.result.changes.flatMap((c) => c.factIds);
    expect(wanted.length).toBeGreaterThan(0);
    expect(wanted.filter((id) => !shown.has(id))).toEqual([]);
  });
});

describe("where a finding comes from", () => {
  it("knows an address from other words", () => {
    expect(siteName("www.rbi.org.in")).toBe("rbi.org.in");
    expect(siteName("münchen.de")).toBe("münchen.de");
    expect(siteName("4 of 6 sources agree")).toBeNull();
    expect(siteName("a.b/c")).toBeNull();
    expect(siteName(undefined)).toBeNull();
  });

  it("gives a site the same look every time", () => {
    expect(lookOf("rbi.org.in", 3)).toBe(lookOf("rbi.org.in", 3));
    for (const name of ["a.de", "b.de", "ncsu.edu"]) expect(lookOf(name, 3)).toBeLessThan(3);
  });

  it("says the year only when a page was already old", () => {
    const at = Date.UTC(2026, 11, 23);
    expect(oldYear("2018-11-15", at)).toBe("2018");
    expect(oldYear("2024-09-17", at)).toBe("2024");
    expect(oldYear("2024-12-30", at)).toBeNull();
    expect(oldYear("2026", at)).toBeNull();
    // only a year: it may have been its last month
    expect(oldYear("2024", at)).toBeNull();
    expect(oldYear("2023", at)).toBe("2023");
    expect(oldYear("last spring", at)).toBeNull();
    expect(oldYear(undefined, at)).toBeNull();
  });
});
