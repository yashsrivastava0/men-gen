import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ByHand } from "~/components/build";
import { changesOf } from "~/components/plan/book/choice";
import { Looks } from "~/components/plan/book/Looks";
import { OfferRow, Question } from "~/components/plan/book/Parts";
import type { AgentPart, LiveEvent } from "~/session/live/agent";
import { spec } from "~/session/live/spec";
import { costOf, secondYesOf, whyNoChange } from "~/session/live/spec-book";
import { NO_VIEWS, type SpecViews } from "~/session/live/spec-plan";
import { needsOf, type SpecEvent, SpecStory } from "~/session/live/spec-story";
import { emptyState, reduce } from "~/session/reducer";
import { statusLine } from "~/session/status";
import { troubleOf } from "~/session/trouble";
import type { StudioEvent } from "~/session/types";

const HASH = "a".repeat(64);
const NEXT = "b".repeat(64);

/** A page as Spec sends it, with text that would do harm if it were ever read as markup. */
const PAGE = {
  main_screen: { id: "SCR-001", name: "Free times" },
  looks: [1, 2, 3].map((n) => ({
    number: n,
    name: n === 1 ? '<img src=x onerror="alert(1)">' : `Look ${n}`,
    idea: "An idea.",
    sentence: `Look ${n}: one sentence.`,
    recommended: n === 2,
    colours: [
      { role: "main", light: "#134925", dark: "#8FCB9F", yours: true },
      { role: "ground", light: "url(x)", dark: "red" },
    ],
    typefaces: [{ name: "pair", families: ["system", "Inter"] }],
    drawing: `/api/runs/run_1/drawings/SCR-001.A.svg?look=${n}`,
  })),
  recommended_look: 2,
  picked_look: 0,
  chosen_look: 0,
  in_short: "Neighbours book a room.",
  will_be_built: ["One machine, one time."],
  offers: [{ id: "OFF-01", title: "a reminder", what: "Before the time.", taken: null }],
  open_points: [
    {
      id: "CHK-001",
      question: "How far ahead?",
      options: [{ text: "A week", changes: "a list" }, { text: "Tomorrow" }],
      stand_in: "A week",
    },
  ],
  answered: [],
  differs: [],
  holes: Array.from({ length: 9 }, (_, i) => ({ text: `Hole ${i}`, code: "B-01", details: [] })),
  second_read: ["Every screen was read a second time: 1 things to mend or add, 1 screens changed."],
  label: "MOCK",
};

describe("the page Spec sends", () => {
  const page = secondYesOf(PAGE);

  it("is read in the website's words", () => {
    expect(page?.looks.map((l) => l.number)).toEqual([1, 2, 3]);
    expect(page?.looks[1]?.sentence).toBe("One sentence.");
    expect(page?.looks[0]?.drawing).toBe("/agents/spec/runs/run_1/drawings/SCR-001.A.svg?look=1");
    expect(page?.looks[0]?.colours).toEqual([
      { role: "main", light: "#134925", dark: "#8FCB9F", yours: true },
    ]);
    expect(page?.looks[0]?.letters).toEqual(["The phone's own letters", "Inter"]);
    expect(page?.offers[0]).toMatchObject({ title: "A reminder", taken: false });
    // the ready answer is offered once
    expect(page?.points[0]?.options.map((o) => o.text)).toEqual(["Tomorrow"]);
    // none is left out without a word: the page folds a long list
    expect(page?.holes).toHaveLength(9);
    expect(page?.secondRead).toHaveLength(1);
    expect(page?.practice).toBe(true);
  });

  it.each([
    "https://evil.example/x.svg",
    "javascript:alert(1)",
    "/api/runs/run_1/drawings/../run.json",
    "/api/runs/run_1/pack/file?path=x",
  ])("never loads %s", (drawing) => {
    const got = secondYesOf({ ...PAGE, looks: [{ number: 1, drawing }] });
    expect(got?.looks[0]?.drawing).toBe("");
  });

  it("holds up when there is nothing", () => {
    expect(secondYesOf(null)).toBeNull();
    expect(secondYesOf({ looks: [] })).toMatchObject({
      looks: [],
      offers: [],
      points: [],
      holes: [],
      secondRead: [],
    });
  });

  it("counts as a change only what differs from the plan", () => {
    if (!page) throw new Error("no page");
    const same = {
      offers: { "OFF-01": false },
      answers: { "CHK-001": { kind: "own" as const, text: "  " } },
    };
    expect(changesOf(page, same)).toEqual({ offers: {}, answers: {} });
    const other = {
      offers: { "OFF-01": true, "OFF-99": true },
      answers: { "CHK-001": { kind: "option" as const, text: "Tomorrow" } },
    };
    expect(changesOf(page, other)).toEqual({
      offers: { "OFF-01": true },
      answers: { "CHK-001": "Tomorrow" },
    });
  });
});

describe("what the page draws", () => {
  const page = secondYesOf(PAGE);
  if (!page) throw new Error("no page");
  const looks = (list = page.looks) =>
    renderToStaticMarkup(
      createElement(Looks, {
        looks: list,
        suggested: 2,
        picked: 2,
        screen: "Free times",
        open: true,
        onPick() {},
      }),
    );

  it("shows the looks as radio buttons and drawings as pictures, and all text as text", () => {
    const html = looks();
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html.match(/<img /g)).toHaveLength(3);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
    expect(html).toContain("Our suggestion");
  });

  it("holds up with no look and with no drawing", () => {
    expect(looks([])).toContain("no looks to choose from");
    const bare = page.looks.slice(1, 2).map((l) => ({ ...l, drawing: "" }));
    expect(looks(bare)).toContain("No drawing of this look.");
    expect(looks(bare)).not.toContain("<img");
  });

  it("chooses the ready answer, and keeps room for one's own", () => {
    const [point] = page.points;
    if (!point) throw new Error("no point");
    const html = renderToStaticMarkup(
      createElement(Question, { point, said: undefined, open: true, onAnswer() {} }),
    );
    expect(html).toMatch(/type="radio"[^>]*checked=""[^>]*>(<[^>]*>)*A week/);
    expect(html).toContain("My own answer");
    const [offer] = page.offers;
    if (!offer) throw new Error("no offer");
    const row = renderToStaticMarkup(
      createElement(OfferRow, { offer, taken: false, open: false, onTake() {} }),
    );
    expect(row).toContain("Leave it");
    expect(row).toContain("disabled");
  });
});

// ---- the run ----------------------------------------------------------------------------------------

let seq = 0;
const event = (type: string, data = {}, step = ""): SpecEvent => ({ seq: ++seq, type, at: 5, step, data });
const views = (hash: string, looks: unknown = PAGE): SpecViews => ({
  ...NO_VIEWS,
  g15: { inventory: [] },
  graph: {},
  g2: { content_hash: hash, summary: { text: "A small app." } },
  data: {},
  tree: { files: [] },
  looks,
});
const tell = (story: SpecStory, list: SpecEvent[], hash: string) =>
  list.flatMap((e) => story.tell(e, needsOf(e) ? views(hash) : NO_VIEWS));
const STARTED: LiveEvent = { at: 1, type: "project.started", idea: "A room", title: "Room" };
const numbered = (events: LiveEvent[]) =>
  [STARTED, ...events].map((e, i) => ({ ...e, seq: i + 1 }) as StudioEvent);

describe("a build book, from the start to the yes with a change between", () => {
  const story = new SpecStory();
  const written = tell(
    story,
    [
      event("run.queued"),
      event("run.started"),
      event("step.started", {}, "book_sort"),
      event("step.started", {}, "book_backbone"),
      event("step.started", {}, "book_looks"),
      event("step.started", {}, "book_print"),
      event("gate.opened", { gate: "g2" }, "g2"),
    ],
    HASH,
  );
  const again = tell(
    story,
    [
      event("run.queued", { change: true }),
      event("run.started"),
      event("step.started", {}, "book_sort"),
      event("gate.opened", { gate: "g2" }, "g2"),
    ],
    NEXT,
  );
  const yes = tell(story, [event("run.finished", { content_hash: NEXT })], NEXT);

  it("says in plain words what is being done, once for steps that run side by side", () => {
    const doing = written.flatMap((e) => (e.type === "plan.phase" ? [e.doing] : []));
    expect(doing).toEqual([
      "Sorting what you asked for",
      "Deciding what the app keeps and where each screen leads, and drawing up three looks",
      "Writing it all down",
    ]);
    expect(JSON.stringify(written)).not.toContain("book_");
  });

  it("asks for no choice in the middle and offers the plan with its looks", () => {
    expect(written.map((e) => e.type)).not.toContain("plan.releases.asked");
    const ready = written.find((e) => e.type === "plan.ready");
    expect(ready?.type === "plan.ready" && ready.plan).toMatchObject({ version: 1, hash: HASH, confirm: [] });
    expect(statusLine(reduce(emptyState(), numbered(written)))).toBe("Choose how your app looks");
  });

  it("writes again after a change and offers the next version", () => {
    expect(again[0]).toMatchObject({ type: "work.started", work: "updating_plan" });
    expect(again.find((e) => e.type === "work.finished")).toMatchObject({ work: "updating_plan" });
    expect(again.at(-1)).toMatchObject({ type: "plan.changed", plan: { version: 2, hash: NEXT } });
    expect(yes[0]).toMatchObject({ type: "approved", approval: { version: 2, hash: NEXT } });
    const state = reduce(emptyState(), numbered([...written, ...again, ...yes]));
    expect(state.approvals.plan?.version).toBe(2);
    expect(state.work).toBeNull();
  });
});

describe("the plan is approved: what builds it", () => {
  const handover = (data: Record<string, unknown>) =>
    tell(new SpecStory(), [event("run.finished", { content_hash: HASH, ...data })], HASH).flatMap((e) =>
      e.type === "handover" ? [e.handover] : [],
    )[0];

  it("shows the folder of the book and the command, live only for a plan that was written live", () => {
    const folder = "/work/it's here/run_1/book";
    expect(handover({ book: folder, offline: false })?.byHand).toEqual({
      folder,
      command: "cd harness && LLM_MODE=live node src/cli/main.ts build '/work/it'\\''s here/run_1/book'",
    });
    expect(handover({ book: folder, offline: true })?.byHand?.command).not.toContain("LLM_MODE");
    expect(handover({ book: folder })?.next).not.toContain("not connected");
  });

  it("says that there is no builder when Spec names no folder", () => {
    expect(handover({})?.byHand).toBeUndefined();
    expect(handover({})?.next).toContain("not connected");
  });

  it("stands on the page as text, never as markup", () => {
    const page = renderToStaticMarkup(
      createElement(ByHand, { folder: "/a/<b>book</b>", command: "build '/a/<b>book</b>'", saved: true }),
    );
    expect(page).toContain("/a/&lt;b&gt;book&lt;/b&gt;");
    expect(page).toContain("Open a terminal");
  });
});

describe("a change that ends half way", () => {
  const FIRST = [
    event("run.queued"),
    event("step.started", {}, "book_print"),
    event("gate.opened", { gate: "g2" }, "g2"),
  ];
  const CHANGE = [event("run.queued", { change: true }), event("step.started", {}, "book_backbone")];
  const BACK = event("gate.opened", { gate: "g2", taken_back: true }, "g2");
  const ends = {
    "is stopped": event("run.partial", { reason: "stop" }),
    "runs out of money": event("run.partial", { reason: "budget_cap" }),
    breaks: event("run.failed", { error: "x" }),
  };

  it.each(Object.entries(ends))("that %s can be taken back, and is no new version", (_, end) => {
    const story = new SpecStory();
    const before = [...tell(story, FIRST, HASH), ...tell(story, CHANGE, HASH)];
    expect(story.canTakeBack).toBe(false);
    before.push(...tell(story, [end], HASH));
    expect(story.canTakeBack).toBe(true);
    const half = reduce(emptyState(), numbered(before));
    expect(half.work?.stopped === true || half.failure?.work === "updating_plan").toBe(true);

    const back = tell(story, [BACK], HASH);
    expect(back.map((e) => e.type)).not.toContain("plan.changed");
    const state = reduce(emptyState(), numbered([...before, ...back]));
    expect(state).toMatchObject({ work: null, failure: null, plan: { doc: { version: 1, hash: HASH } } });
    expect(state.chat.at(-1)).toMatchObject({ kind: "notice", text: expect.stringContaining("taken back") });
    expect(story.canTakeBack).toBe(false);

    // the next change counts on from there
    const next = tell(story, [...CHANGE, event("gate.opened", { gate: "g2" }, "g2")], NEXT);
    expect(next.at(-1)).toMatchObject({ type: "plan.changed", plan: { version: 2, hash: NEXT } });
  });

  it("goes on when it is asked to", () => {
    const story = new SpecStory();
    tell(story, [...FIRST, ...CHANGE, ends["is stopped"]], HASH);
    const on = tell(story, [event("run.queued", { resume: true })], HASH);
    expect(on).toEqual([{ at: 5, type: "work.resumed", work: "updating_plan" }]);
    expect(story.canTakeBack).toBe(false);
  });

  it("is told without a dead end", () => {
    const story = new SpecStory();
    const told = tell(story, [...FIRST, ...CHANGE, ends.breaks], HASH);
    const { failure } = reduce(emptyState(), numbered(told));
    if (!failure) throw new Error("no failure");
    const said = troubleOf(failure);
    expect(said).toMatchObject({ title: "Your plan did not change", way: null });
    expect(said.text).toContain("It is as it was before.");
  });

  it("is not offered for the first writing of a plan", () => {
    const story = new SpecStory();
    tell(story, [event("run.queued"), event("run.partial", { reason: "stop" })], HASH);
    expect(story.canTakeBack).toBe(false);
  });
});

describe("what a change costs", () => {
  const PREVIEW = {
    mode: "live",
    estimate: { low_micros: 212_345, high_micros: 640_001 },
    remaining_micros: 3_209_999,
    live: { allowed: true, blocked: null },
  };
  it("is said with what is left, never too little and never too much", () => {
    expect(costOf(PREVIEW)).toEqual({
      fits: true,
      text: "This costs USD 0.22 to USD 0.65. USD 3.20 is left for this plan.",
    });
    expect(costOf({ ...PREVIEW, mode: "offline" })).toBeNull();
    expect(costOf(null)).toBeNull();
  });
  it("is refused in words of the page", () => {
    const blocked = { code: "refused_estimate", high_micros: 640_001, remaining_micros: 300_000 };
    const cost = costOf({ ...PREVIEW, live: { allowed: false, blocked } });
    expect(cost?.fits).toBe(false);
    expect(cost?.text).toContain("up to USD 0.65, but only USD 0.30 is left");
    for (const code of ["refused_estimate", "budget_blocked", "not_ready"])
      expect(whyNoChange({ code })).toContain("approve the plan as it is");
    expect(whyNoChange({ code: "conflict" })).toBe("");
  });
});

describe("what the page sends", () => {
  let asked: { method: string; path: string; body: Record<string, unknown> | null }[] = [];
  let hash = HASH;
  let status = "awaiting_g2";
  let told: LiveEvent[] = [];
  let part: AgentPart | null = null;
  const json = (data: unknown, code = 200) =>
    new Response(JSON.stringify(data), { status: code, headers: { "content-type": "application/json" } });
  let refusal: Record<string, unknown> | null = null;
  let events: { seq: number; type: string; step?: string; data?: Record<string, unknown> }[] = [];
  const FIRST = [
    { seq: 1, type: "run.queued" },
    { seq: 2, type: "step.started", step: "book_print" },
    { seq: 3, type: "gate.opened", data: { gate: "g2" } },
  ];

  beforeEach(() => {
    asked = [];
    told = [];
    hash = HASH;
    status = "awaiting_g2";
    refusal = null;
    events = [...FIRST];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      const path = url.replace("/agents/spec/runs/run_1", "").split("?")[0] ?? "";
      if (path === "/events") {
        const body = events.map((e) => `id: ${e.seq}\ndata: ${JSON.stringify(e)}\n\n`).join("");
        return new Response(body, { headers: { "content-type": "text/event-stream" } });
      }
      const method = init.method ?? "GET";
      const sent = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      asked.push({ method, path, body: sent });
      if (method === "POST") {
        if (refusal) return json({ error: refusal }, 409);
        if (path === "/changes/preview")
          return json({
            mode: "live",
            estimate: { low_micros: 100_000, high_micros: 200_000 },
            remaining_micros: 1_000_000,
          });
        if (path === "/take-back") return json({ status: "awaiting_g2" });
        if (sent?.content_hash !== hash)
          return json({ error: { code: "conflict", content_hash: hash } }, 409);
        return json({ status: "queued" }, 202);
      }
      if (path === "") return json({ book: true, status, last_seq: events.length, content_hash: hash });
      if (path === "/views/looks") return json(PAGE);
      return json(views(hash)[path === "/views/g2" ? "g2" : path === "/pack/tree" ? "tree" : "data"]);
    });
    part = spec.follow("run_1", { events: (e) => told.push(...e), link: () => {} });
  });
  afterEach(() => {
    part?.close();
    vi.unstubAllGlobals();
  });
  const offered = () => vi.waitFor(() => expect(told.some((e) => e.type === "plan.ready")).toBe(true), 5000);
  const posts = () => asked.filter((a) => a.method === "POST").map((a) => [a.path, a.body]);

  it("sends the choices and the yes with the look", async () => {
    await offered();
    const choices = { offers: { "OFF-01": true }, answers: {} };
    expect(await part?.send({ type: "change_plan", hash: HASH, ...choices, look: 3 })).toEqual({ ok: true });
    const yes = { type: "approve" as const, gate: "plan" as const, version: 1, hash: HASH, look: 3 };
    expect(await part?.send(yes)).toEqual({ ok: true });
    expect(posts()).toEqual([
      ["/changes", { content_hash: HASH, ...choices, look: 3 }],
      ["/g2", { decision: "approve", content_hash: HASH, acknowledge_blockers: false, look: 3 }],
    ]);
  });

  it("does not let the pick of a look swallow what is sent after it", async () => {
    await offered();
    await Promise.all([
      part?.send({ type: "change_plan", hash: HASH, offers: {}, answers: {}, look: 1 }),
      part?.send({ type: "change_plan", hash: HASH, offers: { "OFF-01": true }, answers: {} }),
    ]);
    expect(posts()).toHaveLength(2);
  });

  it("takes back only a change that ended half way", async () => {
    await offered();
    expect(part?.send({ type: "take_back" })).toBeNull();
    part?.close();
    told = [];
    events.push(
      { seq: 4, type: "run.queued", data: { change: true } },
      { seq: 5, type: "run.partial", data: { reason: "stop" } },
    );
    part = spec.follow("run_1", { events: (e) => told.push(...e), link: () => {} });
    await vi.waitFor(() => expect(told.at(-1)?.type).toBe("work.stopped"), 5000);
    expect(await part.send({ type: "take_back" })).toEqual({ ok: true });
    expect(posts()).toEqual([["/take-back", {}]]);
    // it goes on in another window: that has to stop first
    refusal = { code: "conflict" };
    status = "running";
    expect(await part.send({ type: "take_back" })).toMatchObject({
      text: expect.stringContaining("Stop that"),
    });
  });

  it("asks what a change costs, and says why it is refused", async () => {
    await offered();
    const change = {
      type: "change_plan" as const,
      hash: HASH,
      offers: { "OFF-01": true },
      answers: {},
    };
    expect(await part?.cost?.(change)).toMatchObject({ fits: true });
    expect(posts()).toEqual([
      ["/changes/preview", { content_hash: HASH, offers: change.offers, answers: {} }],
    ]);
    refusal = { code: "budget_blocked" };
    expect(await part?.send(change)).toMatchObject({
      ok: false,
      text: expect.stringContaining("spending limit"),
    });
    expect(await part?.cost?.(change)).toBeNull();
  });

  it("shows the newer plan when the one on the page is old", async () => {
    await offered();
    hash = NEXT;
    await part?.send({ type: "change_plan", hash: HASH, offers: { "OFF-01": true }, answers: {} });
    expect(told.find((e) => e.type === "plan.changed")).toMatchObject({ plan: { hash: NEXT, version: 2 } });
    expect(told.at(-1)).toMatchObject({ type: "approval.refused", reason: "old_version" });
  });
});
