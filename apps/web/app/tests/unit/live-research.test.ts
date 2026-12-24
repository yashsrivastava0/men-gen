import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentPart, LiveEvent } from "~/session/live/agent";
import { research } from "~/session/live/research";
import { savedResult, sentEvents } from "./live-research-saved";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

/** Research as the page meets it: the recorded run, told as far as the test lets it. */
const events = sentEvents();
let upTo = 0;
let extra: object[] = [];
let snapshot: () => Response;
let result: () => Response;
let asked: { method: string; path: string; body: unknown }[] = [];
let out: ReadableStreamDefaultController<Uint8Array> | null = null;

const frame = (e: { seq?: unknown }) =>
  new TextEncoder().encode(`id: ${e.seq}\nevent: x\ndata: ${JSON.stringify(e)}\n\n`);

async function answer(url: string, init: RequestInit): Promise<Response> {
  const [path = "", query = ""] = url.replace("/agents/research/runs", "").split("?");
  if (path === "/rrn_1/events") {
    const after = Number(new URLSearchParams(query).get("after"));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        out = controller;
        for (const e of [...events.slice(0, upTo), ...extra])
          if (Number(Reflect.get(e, "seq")) > after) controller.enqueue(frame(e));
        if (upTo === events.length || extra.length > 0) controller.close();
      },
    });
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  }
  asked.push({ method: init.method ?? "GET", path, body: init.body ? JSON.parse(String(init.body)) : null });
  if (path === "/rrn_1") return snapshot();
  if (path === "/rrn_1/result") return result();
  if (path === "/rrn_1/skip") return json({ status: "running" }, 202);
  return json({ run_id: "rrn_1" });
}

let part: AgentPart | null = null;
let told: LiveEvent[][] = [];
const types = () => told.flat().map((e) => e.type);
const open = () => {
  part = research.follow("rrn_1", { events: (e) => told.push(e), link: () => {} });
  return part;
};
const sees = (type: LiveEvent["type"]) => vi.waitFor(() => expect(types()).toContain(type), 9000);
const posts = () => asked.filter((a) => a.method === "POST");

beforeEach(() => {
  vi.useFakeTimers();
  upTo = events.length;
  extra = [];
  asked = [];
  told = [];
  out = null;
  snapshot = () => json({ status: "running", last_seq: upTo });
  result = () => json(savedResult());
  vi.stubGlobal("fetch", answer);
});
afterEach(() => {
  part?.close();
  part = null;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("following a run", () => {
  it("tells a finished one at once, asks for the findings once and changes nothing", async () => {
    open();
    await sees("research.finished");
    expect(told).toHaveLength(1);
    expect(asked.filter((a) => a.path === "/rrn_1/result")).toHaveLength(1);
    expect(posts()).toEqual([]);
  });

  it("does not ask for findings before they are saved, and tells news as it comes", async () => {
    upTo = 60;
    open();
    await sees("research.planned");
    expect(told).toHaveLength(1);
    expect(asked.some((a) => a.path === "/rrn_1/result")).toBe(false);
    for (const e of events.slice(60)) out?.enqueue(frame(e));
    await sees("research.finished");
    expect(told.length).toBeGreaterThan(1);
  });

  it("says that it began when the run still waits for its turn", async () => {
    upTo = 0;
    open();
    await sees("work.started");
    expect(types()).toEqual(["handover", "work.started"]);
  });

  it("says when the run is gone", async () => {
    upTo = 0;
    snapshot = () => json({ code: "not_found" }, 404);
    open();
    await sees("work.failed");
    expect(told.flat().at(-1)).toMatchObject({ code: "not_found", retry: false });
  });

  it("finishes without the saved file when it cannot be had", async () => {
    result = () => json({}, 502);
    open();
    await sees("research.finished");
    expect(told.flat().at(-1)).not.toHaveProperty("facts");
  });
});

describe("commands", () => {
  it("stops it once, also when that is pressed twice, and leaves the rest to others", async () => {
    upTo = 60;
    const { send } = open();
    await sees("research.planned");
    expect(send({ type: "write_plan" })).toBeNull();
    expect(send({ type: "retry" })).toBeNull();
    expect(send({ type: "decide_change", id: "x", decision: "add" })).toBeNull();
    const [first, second] = await Promise.all([send({ type: "stop" }), send({ type: "stop" })]);
    expect([first, second]).toEqual([{ ok: true }, { ok: true }]);
    expect(posts().map((a) => a.path)).toEqual(["/rrn_1/skip"]);
  });

  it("has nothing to stop once it is done", async () => {
    const { send } = open();
    await sees("research.finished");
    expect(send({ type: "stop" })).toBeNull();
  });
});

describe("starting a run", () => {
  const brief = { session: "ses_1", version: 2, hash: "abc" };

  it("names the approved Brief and nothing else", async () => {
    expect(await research.start({ ...brief, research: "rrn_0" })).toEqual({ ok: true, run: "rrn_1" });
    expect(posts()).toEqual([{ method: "POST", path: "", body: brief }]);
  });

  it("passes on the real reason of a refusal", async () => {
    vi.stubGlobal("fetch", async () => json({ code: "not_ready", message: "x" }, 409));
    expect(await research.start(brief)).toMatchObject({ ok: false, code: "not_ready" });
  });
});
