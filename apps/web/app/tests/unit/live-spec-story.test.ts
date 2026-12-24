import { describe, expect, it } from "vitest";
import type { LiveEvent } from "~/session/live/agent";
import { NO_VIEWS } from "~/session/live/spec-plan";
import { isLast, needsOf, type SpecEvent, SpecStory } from "~/session/live/spec-story";
import { emptyState, reduce } from "~/session/reducer";
import { savedEvents, savedViews } from "./live-spec-saved";

const small = savedViews("spec-run-1");
const large = savedViews("spec-run-3");
const types = (events: LiveEvent[]) => events.map((e) => e.type);
const tellAll = (story: SpecStory, events: SpecEvent[], views = large) =>
  events.flatMap((e) => story.tell(e, needsOf(e) ? views : NO_VIEWS));

let seq = 0;
const event = (type: string, data = {}, step = ""): SpecEvent => ({ seq: ++seq, type, at: 5, step, data });
const PLAN_AT = 94;

describe("a large app, from the start to the approval", () => {
  const events = savedEvents("spec-run-3");
  const story = new SpecStory();
  const until = (last: number, from = 0) =>
    tellAll(
      story,
      events.filter((e) => e.seq > from && e.seq <= last),
    );
  const toChoice = until(30);
  const toPlan = until(PLAN_AT, 30);
  const toEnd = until(96, PLAN_AT);

  it("hands over once and begins once, with the time Spec expects", () => {
    expect(types(toChoice).slice(0, 2)).toEqual(["handover", "work.started"]);
    expect(toChoice[1]).toMatchObject({ work: "planning", usual: [600, 1260], stoppable: true });
    expect(types([...toChoice, ...toPlan]).filter((t) => t === "handover")).toHaveLength(1);
  });

  it("goes through the phases in order, each said once", () => {
    const phases = [...toChoice, ...toPlan].flatMap((e) => (e.type === "plan.phase" ? [e.phase] : []));
    expect(phases).toEqual(["reading", "outline", "screens", "rules", "checks"]);
  });

  it("asks what can wait, and says what was chosen when Spec has it", () => {
    expect(types(toChoice).slice(-3)).toEqual(["plan.outline", "work.finished", "plan.releases.asked"]);
    expect(types(toPlan).slice(0, 2)).toEqual(["plan.releases.chosen", "work.started"]);
    expect(toPlan[0]).toMatchObject({ later: [] });
  });

  it("marks screens as written batch by batch, and all of them at the end", () => {
    const written = toPlan.flatMap((e) => (e.type === "plan.screens" ? [e.ids] : []));
    expect(written[0]).toEqual(["SCR-S001"]);
    expect(written[1]).toEqual(["SCR-S001", "SCR-S002", "SCR-S003", "SCR-S004", "SCR-S005"]);
    expect(new Set(written.flat()).size).toBe(36);
  });

  it("offers the plan and then says that it is approved, on to the build", () => {
    expect(types(toPlan).slice(-2)).toEqual(["work.finished", "plan.ready"]);
    expect(types(toEnd)).toEqual(["approved", "handover"]);
    expect(toEnd[0]).toMatchObject({ approval: { gate: "plan", version: 1, by: "You" } });
    expect(story.approved).toBe(true);
    expect(story.offered).toBeNull();
  });

  it("tells every event the time it happened", () => {
    for (const e of [...toChoice, ...toPlan, ...toEnd]) expect(e.at).toBeGreaterThan(1.7e12);
  });

  it("is understood by the page", () => {
    const told = [...toChoice, ...toPlan, ...toEnd].map((e, i) => ({ ...e, seq: i + 1 }));
    const state = reduce(emptyState(), told);
    expect(state.plan?.doc?.screens).toHaveLength(36);
    expect(state.approvals.plan).toMatchObject({ version: 1, hash: state.plan?.doc?.hash });
    expect(state.work).toBeNull();
    expect(state.failure).toBeNull();
  });
});

describe("a small app that lacks something", () => {
  const told = tellAll(new SpecStory(), savedEvents("spec-run-1"), small);

  it("shows what is written, says what is missing and offers no second try", () => {
    expect(types(told).slice(-2)).toEqual(["plan.outline", "work.failed"]);
    expect(told.at(-1)).toMatchObject({
      code: "missing_need",
      retry: false,
      text: "The plan lacks something the build cannot do without: what it is, who uses it, apps, roles.",
    });
    expect(types(told)).not.toContain("plan.ready");
  });
});

describe("stops and failures", () => {
  const begun = () => {
    const story = new SpecStory();
    story.tell(event("run.queued"), NO_VIEWS);
    return story;
  };

  it("stops and goes on", () => {
    const story = begun();
    expect(types(story.tell(event("run.partial", { reason: "stop" }), NO_VIEWS))).toEqual(["work.stopped"]);
    expect(story.halted).toBe(true);
    expect(types(story.tell(event("run.queued", { resume: true }), NO_VIEWS))).toEqual(["work.resumed"]);
    expect(story.tell(event("run.resumed"), NO_VIEWS)).toEqual([]);
    expect(story.halted).toBe(false);
  });

  it.each(["budget_cap", "crash", "rate_limit", "no_credit", "plan_invalid"])(
    "can go on after %s",
    (reason) => {
      const story = begun();
      const [failed] = story.tell(event("run.partial", { reason, message: "Traceback" }), NO_VIEWS);
      expect(failed).toMatchObject({ type: "work.failed", code: reason, retry: true });
      expect(JSON.stringify(failed)).not.toContain("Traceback");
      expect(types(story.tell(event("run.resumed"), NO_VIEWS))).toEqual(["work.started"]);
    },
  );

  it("cannot go on after a run that broke", () => {
    const story = begun();
    const [failed] = story.tell(event("run.failed", { error: "KeyError: 'x'" }), NO_VIEWS);
    expect(failed).toMatchObject({ code: "run_failed", retry: false });
    expect(JSON.stringify(failed)).not.toContain("KeyError");
    expect(story.halted).toBe(false);
  });

  it("knows after which events nothing more comes", () => {
    expect(["run.finished", "run.partial", "run.failed"].map((t) => isLast(event(t)))).toEqual([
      true,
      true,
      true,
    ]);
    expect(isLast(event("gate.opened"))).toBe(false);
  });
});

describe("a plan that changed", () => {
  const withHash = (hash: string) => ({ ...large, g2: { ...(large.g2 as object), content_hash: hash } });

  it("comes as the next version, once", () => {
    const story = new SpecStory();
    story.tell(event("run.queued"), NO_VIEWS);
    story.tell(event("validators.done", { gate: 3, content_hash: "a" }), NO_VIEWS);
    expect(types(story.tell(event("gate.opened", { gate: "g2" }), withHash("a")))).toContain("plan.ready");

    const told = story.renew(9, withHash("b"));
    expect(types(told)).toEqual(["plan.screens", "plan.changed"]);
    expect(told.at(-1)).toMatchObject({ plan: { version: 2, hash: "b" } });
    expect(story.renew(10, withHash("b"))).toEqual([]);
  });

  it("is told only in its newest version when both are read at once", () => {
    const story = new SpecStory();
    story.tell(event("run.queued"), NO_VIEWS);
    const now = withHash("b");
    story.tell(event("validators.done", { gate: 3, content_hash: "a" }), NO_VIEWS);
    expect(types(story.tell(event("gate.opened", { gate: "g2" }), now))).not.toContain("plan.ready");
    story.tell(event("validators.done", { gate: 3, content_hash: "b" }), NO_VIEWS);
    const told = story.tell(event("gate.opened", { gate: "g2" }), now);
    expect(told.at(-1)).toMatchObject({ type: "plan.ready", plan: { version: 2, hash: "b" } });
  });
});
