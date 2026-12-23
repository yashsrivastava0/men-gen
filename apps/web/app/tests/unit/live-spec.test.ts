import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentPart, LiveEvent } from "~/session/live/agent";
import { type Json, object } from "~/session/live/json";
import { spec } from "~/session/live/spec";
import type { Link } from "~/session/types";
import { answer, savedEvents, savedViews } from "./live-spec-saved";

/** Spec as the page meets it: the saved large run, played as far as the test lets it. */
class Spec {
  events = savedEvents("spec-run-3").map((e) => ({ ...e, at: new Date(e.at).toISOString() }));
  views = { ...savedViews("spec-run-3") };
  /** How far the run has come. */
  upTo = 0;
  status = "running";
  approved: string | null = null;
  hash = String(object(this.views.g2).content_hash);
  /** Answers instead of the usual one, by method and address; "offline" breaks the connection. */
  instead = new Map<string, () => Response | "offline">();
  asked: { method: string; path: string; body: unknown }[] = [];
  private listeners = new Set<ReadableStreamDefaultController<Uint8Array>>();

  go(upTo: number, status = this.status) {
    const news = this.events.filter((e) => e.seq > this.upTo && e.seq <= upTo);
    this.upTo = upTo;
    this.status = status;
    for (const out of this.listeners) this.send(out, news);
  }

  private send(out: ReadableStreamDefaultController<Uint8Array>, events: typeof this.events) {
    const bytes = new TextEncoder();
    for (const e of events) {
      out.enqueue(bytes.encode(`id: ${e.seq}\ndata: ${JSON.stringify(e)}\n\n`));
      if (/^run\.(finished|partial|failed)$/.test(e.type)) {
        this.listeners.delete(out);
        out.close();
        return;
      }
    }
  }

  private stream(after: number): Response {
    let mine: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start: (out) => {
        mine = out;
        this.listeners.add(out);
        this.send(
          out,
          this.events.filter((e) => e.seq > after && e.seq <= this.upTo),
        );
      },
      cancel: () => {
        this.listeners.delete(mine);
      },
    });
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  }

  answer(method: string, path: string, body: Json): Response | "offline" {
    const own = this.instead.get(`${method} ${path}`);
    if (own) return own();
    const { views } = this;
    if (method === "GET") {
      if (path === "") return json(this.snapshot());
      if (path === "/pack/tree") return json(views.tree);
      const view = /^\/views\/(g15|g2|graph|data)$/.exec(path)?.[1] as "g15" | "g2" | "graph" | "data";
      return view ? json(views[view]) : json({ error: { code: "not_found" } }, 404);
    }
    if (path === "/g15") this.go(94, "awaiting_g2");
    if (path === "/g2") {
      if (body.content_hash !== this.hash) return json(object(answer("spec-run-3", "g2-stale")), 409);
      this.approved = this.hash;
      this.go(96, "approved");
    }
    return json({ status: this.status });
  }

  snapshot(): Json {
    return {
      status: this.status,
      last_seq: this.upTo,
      gates: { g15: this.upTo >= 31 ? "closed" : "open" },
      content_hash: this.hash,
      approved_hash: this.approved,
    };
  }

  fetch = async (url: string, init: RequestInit): Promise<Response> => {
    const [path = "", query = ""] = url.replace("/agents/spec/runs/run_1", "").split("?");
    if (path === "/events") return this.stream(Number(new URLSearchParams(query).get("after")));
    const method = init.method ?? "GET";
    const body: unknown = init.body ? JSON.parse(String(init.body)) : null;
    this.asked.push({ method, path, body });
    const reply = this.answer(method, path, object(body));
    if (reply === "offline") throw new TypeError("no network");
    return reply;
  };

  sent = (path: string) => this.asked.filter((a) => a.method === "POST" && a.path === path);
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

let agent: Spec;
let part: AgentPart | null = null;
let told: LiveEvent[][] = [];
let links: Link[] = [];
const types = () => told.flat().map((e) => e.type);
const last = () => told.flat().at(-1);
const open = () => {
  part = spec.follow("run_1", {
    events: (events) => told.push(events),
    link: (link) => links.push(link),
  });
  return part;
};
const sees = (type: LiveEvent["type"]) => vi.waitFor(() => expect(types()).toContain(type), 9000);
const offered = () => ({
  type: "approve" as const,
  gate: "plan" as const,
  version: 1,
  hash: agent.hash,
});

beforeEach(() => {
  vi.useFakeTimers();
  agent = new Spec();
  told = [];
  links = [];
  vi.stubGlobal("fetch", agent.fetch);
});
afterEach(() => {
  part?.close();
  part = null;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("opening a project", () => {
  it("tells everything until now at once, and asks nothing of Spec", async () => {
    agent.go(96, "approved");
    open();
    await sees("approved");
    expect(told).toHaveLength(1);
    expect(types()).toContain("plan.ready");
    expect(agent.asked.filter((a) => a.method === "POST")).toEqual([]);
  });

  it("fetches a view once for all the events that need it", async () => {
    agent.go(94, "awaiting_g2");
    open();
    await sees("plan.ready");
    expect(agent.asked.filter((a) => a.path === "/views/g15")).toHaveLength(1);
  });

  it("says when the run is gone", async () => {
    agent.instead.set("GET ", () => json({ error: { code: "not_found" } }, 404));
    open();
    await sees("work.failed");
    expect(last()).toMatchObject({ code: "not_found", retry: false });
  });
});

describe("from the choice to the approval", () => {
  it("sends the choice, then the approval of exactly this plan, and waits for Spec's word", async () => {
    agent.go(30, "paused_g15");
    const { send } = open();
    await sees("plan.releases.asked");
    const asked = told.flat().find((e) => e.type === "plan.releases.asked");
    const first = asked?.type === "plan.releases.asked" ? (asked.first[0]?.id ?? "") : "";
    expect(send({ type: "stop" })).toBeNull();

    expect(await send({ type: "choose_releases", later: [first] })).toEqual({ ok: true });
    expect(agent.sent("/g15")[0]?.body).toEqual({
      decision: "approve",
      moves: ["SCR-S001", "SCR-S002", "SCR-S003"].map((item) => ({ item, to: "later" })),
      everything_in_one_release: false,
    });
    await sees("plan.ready");
    expect(told.flat().find((e) => e.type === "plan.releases.chosen")).toMatchObject({ later: [first] });

    expect(types()).not.toContain("approved");
    expect(await send({ ...offered(), acceptBlockers: true })).toEqual({ ok: true });
    expect(agent.sent("/g2").map((a) => a.body)).toEqual([
      { decision: "approve", content_hash: agent.hash, acknowledge_blockers: true },
    ]);
    await sees("approved");
  });

  it("sends an approval that is pressed twice only once", async () => {
    agent.go(94, "awaiting_g2");
    const { send } = open();
    await sees("plan.ready");
    await Promise.all([send(offered()), send(offered())]);
    expect(agent.sent("/g2")).toHaveLength(1);
  });
});

describe("an approval that is not simply accepted", () => {
  const ready = async () => {
    agent.go(94, "awaiting_g2");
    const { send } = open();
    await sees("plan.ready");
    return send;
  };

  it("shows the newest plan and why, when the plan changed", async () => {
    const send = await ready();
    const old = offered();
    const refusal = object(object(object(answer("spec-run-3", "g2-stale")).error));
    agent.hash = "f".repeat(64);
    agent.views.g2 = { ...object(agent.views.g2), content_hash: agent.hash };
    agent.instead.set("POST /g2", () => json({ error: { ...refusal, content_hash: agent.hash } }, 409));

    expect(await send(old)).toEqual({ ok: true });
    expect(types().slice(-3)).toEqual(["plan.screens", "plan.changed", "approval.refused"]);
    expect(last()).toMatchObject({
      reason: "old_version",
      text: "The plan changed after you opened it. Please look at version 2 before you approve it.",
    });
    expect(agent.sent("/g2")).toHaveLength(1);
  });

  it("looks at the run when no answer came, and never sends it again", async () => {
    const send = await ready();
    agent.instead.set("POST /g2", () => {
      agent.approved = agent.hash;
      agent.go(96, "approved");
      return "offline";
    });
    expect(await send(offered())).toEqual({ ok: true });
    await sees("approved");
    expect(agent.sent("/g2")).toHaveLength(1);
  });

  it("says that it did not arrive when Spec does not have it", async () => {
    const send = await ready();
    agent.instead.set("POST /g2", () => "offline");
    const result = await send(offered());
    expect(result).toMatchObject({ ok: false, code: "offline" });
    expect(result?.ok === false && result.text).toMatch(/did not arrive.*press it again/);
    expect(agent.sent("/g2")).toHaveLength(1);
    expect(types()).not.toContain("approved");
  });

  it("says that nobody knows when the run cannot be read either", async () => {
    const send = await ready();
    agent.instead.set("POST /g2", () => "offline");
    agent.instead.set("GET ", () => "offline");
    const sent = send(offered());
    await vi.advanceTimersByTimeAsync(5000);
    expect(await sent).toMatchObject({ ok: false, text: expect.stringMatching(/we do not know/) });
  });

  it("asks for the tick when checks are open", async () => {
    const send = await ready();
    agent.instead.set("POST /g2", () =>
      json({ error: { code: "gate_required", blocking_checks: [{ code: "V-08" }] } }, 409),
    );
    expect(await send(offered())).toEqual({ ok: true });
    expect(last()).toMatchObject({ type: "approval.refused", reason: "blocked" });
  });
});

describe("when something is the matter", () => {
  it("does not offer a plan it could not load, and loads it when asked to try again", async () => {
    agent.instead.set("GET /views/g2", () => json({}, 502));
    agent.go(94, "awaiting_g2");
    const { send } = open();
    await sees("work.failed");
    expect(last()).toMatchObject({ code: "agent_down", retry: true });
    expect(types()).not.toContain("plan.ready");

    agent.instead.clear();
    expect(await send({ type: "retry" })).toEqual({ ok: true });
    await sees("plan.ready");
    // the page's own trouble is nothing Spec has to do with
    expect(agent.sent("/resume")).toEqual([]);
  });

  it("goes on from where it was after a stop", async () => {
    const stop = { seq: 0, type: "run.partial", at: new Date().toISOString(), step: "screens" };
    agent.events.splice(40, 0, { ...stop, data: { reason: "stop" } });
    agent.events = agent.events.map((e, i) => ({ ...e, seq: i + 1 }));
    agent.go(40, "running");
    const { send } = open();
    await vi.waitFor(() => expect(types()).toContain("plan.phase"), 9000);
    expect(await send({ type: "stop" })).toEqual({ ok: true });
    agent.go(41, "partial");
    await sees("work.stopped");
    expect(await send({ type: "resume" })).toEqual({ ok: true });
    expect(agent.sent("/resume")).toHaveLength(1);
  });
});

describe("a file of the plan", () => {
  it("is fetched when it is opened, once, and asked for again after a failure", async () => {
    agent.go(94, "awaiting_g2");
    const { file } = open();
    await sees("plan.ready");
    const asks = () => agent.asked.filter((a) => a.path === "/pack/file").length;
    const before = asks();
    const words = () => new Response("# INDEX", { headers: { "content-type": "text/markdown" } });

    expect(await file?.("INDEX.md")).toBeNull();
    agent.instead.set("GET /pack/file", words);
    expect(await file?.("INDEX.md")).toBe("# INDEX");
    expect(await file?.("INDEX.md")).toBe("# INDEX");
    expect(asks()).toBe(before + 2);
  });
});

describe("starting a run", () => {
  const brief = { session: "ses_1", version: 2, hash: "abc" };
  const starts = (reply: () => Response) => vi.stubGlobal("fetch", async () => reply());

  it("gives the run's name", async () => {
    starts(() => json({ run_id: "run_9" }));
    expect(await spec.start(brief)).toEqual({ ok: true, run: "run_9" });
  });

  it("passes on the real reason, in both shapes it comes in", async () => {
    starts(() => json({ code: "not_approved", message: "x" }, 409));
    expect(await spec.start(brief)).toMatchObject({ ok: false, code: "not_approved" });
    starts(() => json({ error: { code: "budget_blocked", message: "x" } }, 409));
    expect(await spec.start(brief)).toMatchObject({ ok: false, code: "budget_blocked" });
  });
});
