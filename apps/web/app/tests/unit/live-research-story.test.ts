import { describe, expect, it } from "vitest";
import { reportOf } from "~/components/research/board";
import type { LiveEvent } from "~/session/live/agent";
import { type Json, rows } from "~/session/live/json";
import {
  isLast,
  lastWords,
  needsResult,
  type ResearchEvent,
  ResearchStory,
} from "~/session/live/research-story";
import { emptyState, reduce } from "~/session/reducer";
import type { ProjectState } from "~/session/types";
import { realResult, savedEvents, savedResult } from "./live-research-saved";

const types = (events: LiveEvent[]) => events.map((e) => e.type);
const stateOf = (events: LiveEvent[]): ProjectState =>
  reduce(
    emptyState(),
    events.map((e, i) => ({ ...e, seq: i + 1 })),
  );
const tellAll = (events: ResearchEvent[], result: unknown = savedResult(), story = new ResearchStory()) =>
  events.flatMap((e) => story.tell(e, needsResult(e) ? result : null));

let seq = 0;
const event = (type: string, detail: Json = {}, topic = ""): ResearchEvent => ({
  seq: ++seq,
  type,
  at: 5,
  topic,
  detail,
  counters: {},
});
const planned = (...ids: string[]) =>
  event("plan.ready", {
    targets: ids.map((id) => ({ id, label: `topic ${id}`, job: "flows", slots_required: 2 })),
  });

describe("a run from beginning to end", () => {
  const events = savedEvents();
  const told = tellAll(events);
  const state = stateOf(told);

  it("begins at once, before there are topics", () => {
    expect(types(told).slice(0, 3)).toEqual(["handover", "work.started", "research.planned"]);
    expect(types(tellAll(events.slice(0, 1)))).toEqual(["handover", "work.started"]);
  });

  it("shows findings while they are checked, with the site and no more than that", () => {
    const half = stateOf(tellAll(events.slice(0, 100)));
    const fact = half.research?.facts.find((f) => f.state === "checked");
    expect(fact).toMatchObject({ evidence: "one", site: expect.stringMatching(/\.example$/) });
    expect(fact).not.toHaveProperty("claim");
    expect(half.work).toMatchObject({ kind: "researching" });
    expect(half.research?.now?.text).toBeTruthy();
  });

  it("ends with the findings as they were saved, each of them once", () => {
    const { research } = state;
    expect(research?.status).toBe("finished");
    expect(research?.facts).toHaveLength(rows(savedResult().items).length);
    expect(new Set(research?.facts.map((f) => f.id)).size).toBe(research?.facts.length);
    expect(research?.facts.every((f) => f.claim && f.state === "checked")).toBe(true);
    expect(state.work).toBeNull();
  });

  it("keeps a finding that was on the board, so it can move to its place on the page", () => {
    const before = new Set(told.flatMap((e) => (e.type === "research.fact" ? [e.fact.id] : [])));
    expect(state.research?.facts.every((f) => before.has(f.id))).toBe(true);
  });

  it("settles every topic", () => {
    const states = state.research?.topics.map((t) => t.state) ?? [];
    expect(states).toHaveLength(15);
    expect(states.filter((s) => s === "covered")).toHaveLength(12);
    expect(states).not.toContain("checking");
  });

  it("shows what similar apps have to read, not to decide", () => {
    const { changes, ideas = [] } = state.research?.result ?? { changes: null };
    expect(changes).toEqual([]);
    expect(ideas[0]).toMatchObject({ kind: "feature", text: "Customers", seen: "11 of 23 sources" });
    const onPage = new Set(state.research?.facts.map((f) => f.id));
    expect(ideas.every((i) => i.factIds.length > 0 && i.factIds.every((id) => onPage.has(id)))).toBe(true);
  });

  it("is the same page when only the last words are told, with far fewer events", () => {
    const short = lastWords(told);
    expect(short.length).toBeLessThan(told.length * 0.7);
    const again = stateOf(short);
    const sorted = (s: ProjectState) => s.research?.facts.map((f) => f.id).sort();
    expect(sorted(again)).toEqual(sorted(state));
    expect(again.research?.topics).toEqual(state.research?.topics);
    expect(again.research?.counts).toEqual(state.research?.counts);
  });
});

describe("real results", () => {
  const show = (name: string) => {
    const result = realResult(name);
    const ids = [...new Set(rows(result.items).map((i) => String(i.target_id)))];
    return stateOf(tellAll([planned(...ids), event("run.finished")], result)).research;
  };

  it.each([
    [
      "claude-2026-11-13/big-freight-fleet-india",
      "field",
      /^Claim: attached evidence, claim amount, .* and 5 more$/,
    ],
    [
      "claude-2026-11-13/big-freight-fleet-india",
      "state",
      /^Freight booking: acceptance confirmed, response unclear, status resolved$/,
    ],
    ["claude-2026-11-13/small-bike-repair-porto", "feature", /^Automated SMS and email reminders$/],
    ["claude-2026-11-13/medium-produce-marketplace-nashik", "field", /^Order: /],
  ])("gathers the details of one thing in one line: %s, %s", (name, kind, words) => {
    const ideas = show(name)?.result?.ideas ?? [];
    expect(ideas.filter((i) => i.kind === kind).map((i) => i.text)).toContainEqual(
      expect.stringMatching(words),
    );
    expect(JSON.stringify(ideas)).not.toMatch(/\(None\)|epoch milliseconds/);
    expect(new Set(ideas.map((i) => i.id)).size).toBe(ideas.length);
  });

  it("shows all 885 findings of a large run, the well supported ones first", () => {
    const research = show("claude-2026-11-13/big-freight-fleet-india");
    expect(research?.facts).toHaveLength(885);
    expect(new Set(research?.facts.map((f) => f.id)).size).toBe(885);
    const weak = research?.facts.findIndex((f) => f.evidence === "unchecked") ?? 0;
    expect(research?.facts.slice(weak).every((f) => f.evidence === "unchecked")).toBe(true);
    for (const f of research?.facts ?? []) if (f.url) expect(f.url).toMatch(/^https?:\/\//);
    if (research) expect(reportOf(research).shown).toBe(885);
  });

  it("says where the Brief and the web disagree in plain words, and nothing about websites that differ", () => {
    const research = show("claude-2026-11-13/small-yoga-bengaluru-2-with-effort-floor");
    expect(research?.result?.conflicts.map((c) => c.text)).toEqual([
      "Cancellation of confirmed reserved tickets: your Brief says 4, the web says 50.",
      "Cancellation of confirmed reserved tickets: your Brief says 4, the web says 240.",
    ]);
    expect(show("claude-2026-11-13/big-freight-fleet-india")?.result?.conflicts).toEqual([]);
  });

  it("says what was not found line by line, and the many small questions in one", () => {
    const gaps = show("claude-2026-11-13/small-bike-repair-porto")?.result?.gaps ?? [];
    expect(gaps[0]?.text).toBe("Nothing we could rely on about “Comparable bike repair workshop apps”.");
    expect(gaps).toHaveLength(6);
    expect(gaps.at(-1)?.text).toMatch(/^Smaller questions we did not look into: “.+” and 25 more\.$/);
    expect(new Set(gaps.map((g) => g.id)).size).toBe(gaps.length);
  });
});

describe("ends that are not the usual one", () => {
  it("is partial only when the person stopped it", () => {
    const stopped = stateOf(tellAll([planned("a", "b"), event("run.skipped")]));
    expect(stopped.research?.status).toBe("partial");
    expect(stopped.research?.topics.map((t) => t.state)).toEqual(["dropped", "dropped"]);
    const early = stateOf(tellAll([planned("a", "b"), event("run.finished", { status: "partial" })]));
    expect(early.research?.status).toBe("finished");
    expect(early.research?.topics.map((t) => t.state)).toEqual(["not_found", "not_found"]);
  });

  it("has a page and a way on when it was stopped before there were topics", () => {
    const state = stateOf(tellAll([event("run.started"), event("run.skipped")], { status: "skipped" }));
    expect(state.research).toMatchObject({ status: "partial", topics: [], result: { changes: [] } });
    expect(state.work).toBeNull();
  });

  it("keeps what was seen when the saved file cannot be read", () => {
    const state = stateOf(tellAll(savedEvents(), null));
    expect(state.research?.status).toBe("finished");
    expect(state.research?.facts.length).toBeGreaterThan(30);
  });

  it.each([
    ["interrupted", "interrupted", true],
    ["stalled", "stalled", true],
    ["internal_error", "internal_error", true],
    ["cancelled", "cancelled", false],
    ["BudgetExceeded", "budget_exceeded", false],
    ["", "run_failed", false],
  ])("a failure %s has the code %s and can be begun again: %s", (code, told, retry) => {
    const [, , failed] = tellAll([event("run.failed", { code, reason: "Traceback" })]);
    expect(failed).toMatchObject({ type: "work.failed", work: "researching", code: told, retry });
    expect(JSON.stringify(failed)).not.toContain("Traceback");
  });

  it("knows after which events nothing more comes", () => {
    expect(["run.finished", "run.skipped", "run.failed"].every((t) => isLast(event(t)))).toBe(true);
    expect(isLast(event("target.covered"))).toBe(false);
  });
});

describe("single events", () => {
  const story = () => {
    const s = new ResearchStory();
    s.tell(planned("a"));
    return s;
  };

  it("takes a finding back that did not hold up", () => {
    const s = story();
    const detail = { fact_id: "f", label: "free trial" };
    const told = [
      ...s.tell(event("fact.found", detail, "a")),
      ...s.tell(event("fact.rejected", { ...detail, reason: "x" }, "a")),
    ];
    expect(told.map((e) => e.type === "research.fact" && [e.fact.label, e.fact.state])).toEqual([
      ["Free trial", "checking"],
      ["Free trial", "set_aside"],
    ]);
  });

  it("lets a rejection without a name pass, and settles the finding at the end", () => {
    const s = story();
    const found = s.tell(event("fact.found", { fact_id: "f", label: "x" }, "a"));
    expect(s.tell(event("fact.rejected", { label: "x", reason: "unsupported_field" }, "a"))).toEqual([]);
    const state = stateOf([
      ...new ResearchStory().tell(planned("a")),
      ...found,
      ...s.tell(event("run.finished")),
    ]);
    expect(state.research?.facts.map((f) => f.state)).toEqual(["set_aside"]);
  });

  it("keeps words from the web as text and links only to web pages", () => {
    const item = {
      id: "RI-1",
      target_id: "a",
      label: "<script>1</script>",
      claim: "<img src=x>",
      evidence: "official",
      sources: [{ domain: "www.shop.example", url: "javascript:alert(1)" }],
    };
    const state = stateOf(tellAll([planned("a"), event("run.finished")], { items: [item] }));
    const [fact] = state.research?.facts ?? [];
    expect(fact).toMatchObject({ label: "<script>1</script>", claim: "<img src=x>", site: "shop.example" });
    expect(fact).not.toHaveProperty("url");
  });

  it("makes nothing of an answer in another shape", () => {
    const strange = { items: [null, 3, { target_id: "a" }], gaps: "x", conflicts: [{}], budget: [] };
    const state = stateOf(tellAll([planned("a"), event("run.finished")], strange));
    expect(state.research?.result).toEqual({ changes: [], conflicts: [], gaps: [], seconds: 0 });
  });
});
