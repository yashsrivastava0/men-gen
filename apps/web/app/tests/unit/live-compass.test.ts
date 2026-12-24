import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveEvent } from "~/session/live/agent";
import { type CompassPart, newConversation, talk, type Unsent } from "~/session/live/compass";
import { type Json, object, rows, text } from "~/session/live/json";
import { emptyState, openBatch, reduce } from "~/session/reducer";
import type { Link, ProjectState, StudioCommand, StudioEvent } from "~/session/types";
import { saved } from "./live-compass-saved";
import packageSaved from "./package-view.json";

/*
 * The connection to Compass, against a stand-in with Compass's rules: an event with a known id is accepted and
 * does nothing, everything goes into one log, the stream counts only what Compass said. It speaks the answers
 * the real one gave (practice mode), and it can fail in the places where a connection fails.
 */

const history = rows(saved("small-bakery/history-approved").items);
/** What Compass said to an event in the saved conversation. */
const said = (turn: string) =>
  history.filter((i) => i.direction === "out" && i.turn_id === turn).map((i) => object(i.payload));
const prepare = history.find((i) => object(i.payload).name === "prepare_questions")?.event_id;
const brief = saved("small-bakery/06-brief");
const view = saved("small-bakery/07-view");
const HASH = text(object(said("p1-a5").findLast((p) => p.type === "brief_ready")).brief_hash);

type Fault = "lost before" | "lost after" | "refused" | "busy";

class Compass {
  log: Json[] = [];
  /** What it says to an event, by its id; otherwise nothing. */
  says: Record<string, Json[]> = {
    idea: [...said("p1-idea"), ...said(String(prepare))],
    "a.BAT-001": said("p1-a1"),
    "a.BAT-002": said("p1-a5"),
  };
  /** What goes wrong with the next events, in order. */
  faults: Fault[] = [];
  gone = false;
  noBrief = false;
  /** The approval page of the complete package; without one the address is unknown, as for an old session. */
  package: Json | null = null;
  document = "";
  asked: { method: string; path: string; body: Json }[] = [];
  private listeners = new Set<ReadableStreamDefaultController<Uint8Array>>();

  put(event: Json, outs: Json[] | null) {
    const at = new Date().toISOString();
    const line = (more: Json) => this.log.push({ idx: this.log.length + 1, at, ...more });
    line({ direction: "in", type: event.type, event_id: event.event_id, payload: event });
    for (const payload of outs ?? []) {
      const seq = this.log.filter((i) => i.seq).length + 1;
      line({ direction: "out", type: payload.type, turn_id: event.event_id, seq, payload });
      for (const out of this.listeners)
        out.enqueue(new TextEncoder().encode(`id: ${seq}\ndata: ${JSON.stringify(payload)}\n\n`));
    }
  }

  fetch = async (url: string, init: RequestInit): Promise<Response> => {
    const [path = "", query = ""] = url.replace("/agents/compass/sessions", "").split("?");
    const search = new URLSearchParams(query);
    const method = init.method ?? "GET";
    const form = init.body instanceof FormData;
    const body = init.body && !form ? object(JSON.parse(String(init.body))) : {};
    if (path === "/ses_1/stream") return this.stream();
    this.asked.push({ method, path: path.replace("/ses_1", ""), body });
    if (path === "") return json({ id: "ses_1" });
    if (this.gone) return json({ code: "not_found" }, 404);
    if (path === "/ses_1/history") {
      const items = this.log.filter((i) => Number(i.idx) > Number(search.get("after")));
      return json({ items, next_after_idx: null });
    }
    if (path === "/ses_1/package/document") return json({ markdown: this.document });
    if (path === "/ses_1/package")
      return this.package ? json(this.package) : json({ code: "not_found" }, 404);
    if (method === "GET") {
      if (this.noBrief) return json({}, 500);
      return json(path.endsWith("/view") ? view : brief);
    }
    const fault = this.faults.shift();
    if (fault === "lost before") throw new TypeError("no network");
    if (fault === "refused") return json({ code: "invalid" }, 422);
    if (fault === "busy") return json({}, 503);
    if (form)
      this.put({ type: "upload_added", source_id: "pending", event_id: "evt_1" }, this.says.file ?? []);
    else if (!this.log.some((i) => i.event_id === body.event_id))
      this.put(body, this.says[text(body.event_id)] ?? this.says[text(body.type)] ?? []);
    if (fault === "lost after") throw new TypeError("no network");
    return json({ accepted: true });
  };

  private stream(): Response {
    let mine: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start: (out) => {
        mine = out;
        this.listeners.add(out);
      },
      cancel: () => {
        this.listeners.delete(mine);
      },
    });
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  }

  /** The ids of the events it was sent, repeats included. */
  get events() {
    return this.asked.filter((a) => a.path === "/events").map((a) => a.body.event_id);
  }
  get gates() {
    return this.asked.filter((a) => a.path === "/gate").map((a) => a.body);
  }
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

let compass: Compass;
let part: CompassPart | null = null;
let state: ProjectState;
let told: StudioEvent[];
let links: Link[];
let kept: { files: readonly string[]; unsent: readonly Unsent[] };

const open = () => {
  part?.close();
  state = emptyState();
  told = [];
  part = talk(
    {
      session: "ses_1",
      title: "Bakery orders",
      idea: "An app for my bakery",
      ...kept,
      keep: (what) => {
        kept = { ...kept, ...what };
      },
    },
    {
      events: (events: LiveEvent[]) => {
        const more = events.map((e, i) => ({ ...e, seq: told.length + i + 1 }) as StudioEvent);
        told.push(...more);
        state = reduce(state, more);
      },
      link: (link) => links.push(link),
    },
  );
};
const send = (command: StudioCommand) => part?.send(command) ?? null;
const sees = (what: () => unknown) => vi.waitFor(() => expect(what()).toBeTruthy(), 30_000);
const answer = (batchId: string): StudioCommand => ({ type: "send_answers", batchId, answers: {} });
/** The page once the first questions are there: the idea goes out by itself. */
const interview = async () => {
  open();
  await sees(() => openBatch(state));
};
const written = async () => {
  await interview();
  await send(answer("BAT-001"));
  await sees(() => openBatch(state)?.id === "BAT-002");
  await send(answer("BAT-002"));
  await sees(() => state.brief);
};
const approve = (version = 9, hash = HASH): StudioCommand => ({
  type: "approve",
  gate: "brief",
  version,
  hash,
});

beforeEach(() => {
  vi.useFakeTimers();
  compass = new Compass();
  links = [];
  kept = { files: [], unsent: [] };
  vi.stubGlobal("fetch", compass.fetch);
});
afterEach(() => {
  part?.close();
  part = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a conversation", () => {
  it("is made once, and says so when it cannot be", async () => {
    expect(await newConversation()).toEqual({ session: "ses_1" });
    compass.faults = ["busy"];
    vi.stubGlobal("fetch", async () => json({}, 502));
    expect(await newConversation()).toMatchObject({ ok: false, code: "agent_down" });
  });

  it("sends the idea as soon as it opens, under its own name, and asks for no size", async () => {
    await interview();
    expect(compass.events).toEqual(["idea"]);
    expect(compass.asked.find((a) => a.body.event_id === "idea")?.body.text).toBe("An app for my bakery");
    expect(state).toMatchObject({ size: null, work: null });
    expect(links.at(-1)).toBe("open");
    expect(kept.unsent).toEqual([]);
  });

  it("is the same page after a refresh, and nothing is sent", async () => {
    await written();
    const before = { ...state, seq: 0 };
    const count = compass.events.length;
    open();
    await sees(() => state.brief);
    expect({ ...state, seq: 0 }).toEqual(before);
    await vi.advanceTimersByTimeAsync(5000);
    expect(compass.events).toHaveLength(count);
  });

  it("hears what happened in another window", async () => {
    await interview();
    compass.put(
      { type: "batch_answer", batch_id: "BAT-001", answers: [], event_id: "a.BAT-001" },
      said("p1-a1"),
    );
    await sees(() => openBatch(state)?.id === "BAT-002");
  });

  it("asks for nothing more of an older conversation that chose a size", async () => {
    compass.put({ type: "command", name: "budget_quick", event_id: "size" }, []);
    open();
    await sees(() => openBatch(state));
    expect(compass.events).toEqual(["idea"]);
  });

  it("names a file as the person did, and says in its place when it could not be read", async () => {
    await interview();
    const words = "menu.pdf is password protected, so I could not open it.";
    compass.says.file = [{ type: "assistant_message", text: words }];
    expect(await part?.attach(new File(["x"], "menu.pdf"))).toEqual({
      ok: false,
      code: "refused",
      text: words,
    });
    expect(state.sources).toMatchObject([{ name: "menu.pdf", state: "failed" }]);
    expect(kept.files).toEqual(["menu.pdf"]);
    const large = { name: "film.mov", size: 16 * 1024 * 1024 } as File;
    expect(await part?.attach(large)).toMatchObject({ ok: false, code: "too_large" });
  });

  it("says where it was asked that a line could not be changed", async () => {
    await interview();
    compass.says.brief_edit = [{ type: "notice", code: "change_failed", text: "x" }];
    expect(await send({ type: "correct", id: "idea.summary", value: "?" })).toMatchObject({ ok: false });
    expect(state.understood?.items[0]?.value).toContain("bakery");
  });
});

describe("a connection that fails", () => {
  it("looks before it sends again: what arrived is not sent twice", async () => {
    await interview();
    compass.faults = ["lost after"];
    await send(answer("BAT-001"));
    await sees(() => openBatch(state)?.id === "BAT-002");
    expect(compass.events.filter((id) => id === "a.BAT-001")).toHaveLength(1);
    expect(state.failure).toBeNull();
    await sees(() => kept.unsent.length === 0);
    expect(compass.events.filter((id) => id === "a.BAT-001")).toHaveLength(1);
  });

  it("sends the same once more when it did not arrive, then lets the person decide", async () => {
    await interview();
    compass.faults = ["lost before"];
    await send(answer("BAT-001"));
    await sees(() => openBatch(state)?.id === "BAT-002");
    expect(compass.events.filter((id) => id === "a.BAT-001")).toHaveLength(2);

    compass.faults = ["lost before", "lost before"];
    await send(answer("BAT-002"));
    await sees(() => state.failure);
    expect(state.failure).toMatchObject({ code: "offline", retry: true });
    expect(kept.unsent).toMatchObject([{ id: "a.BAT-002" }]);
    expect(await send({ type: "retry" })).toEqual({ ok: true });
    expect(state).toMatchObject({ failure: null, work: { kind: "planning_questions" } });
    await sees(() => state.brief);
    expect(new Set(compass.events).size).toBe(3);
  });

  it("keeps what was not sent, and sends it when the project is opened again", async () => {
    await interview();
    compass.faults = ["lost before", "lost before"];
    await send(answer("BAT-001"));
    await sees(() => state.failure);
    open();
    await sees(() => openBatch(state)?.id === "BAT-002");
    expect(kept.unsent).toEqual([]);
    expect(state.answers["Q-002"]).toBeDefined();
  });

  it("does not offer to try again what was refused", async () => {
    await interview();
    compass.faults = ["refused"];
    await send({ type: "say", text: "Hello" });
    await sees(() => state.failure);
    expect(state.failure).toMatchObject({ retry: false });
    expect(kept.unsent).toEqual([]);
  });

  it("sends again under a new name what Compass itself could not do", async () => {
    compass.says["a.BAT-001"] = [{ type: "error", code: "turn_failed", message: "Oops" }];
    compass.says["a.BAT-001.r1"] = said("p1-a1");
    await interview();
    await send(answer("BAT-001"));
    await sees(() => state.failure);
    await send({ type: "retry" });
    await sees(() => openBatch(state)?.id === "BAT-002");
    expect(compass.events.slice(-2)).toEqual(["a.BAT-001", "a.BAT-001.r1"]);
    expect(send({ type: "retry" })).toBeNull();
  });

  it("finds out that Compass was started again in the middle of something", async () => {
    await interview();
    compass.put({ type: "batch_answer", batch_id: "BAT-001", answers: [], event_id: "a.BAT-001" }, null);
    compass.says["a.BAT-001.r1"] = said("p1-a1");
    open();
    await sees(() => state.failure);
    expect(state.failure).toMatchObject({ work: "planning_questions", code: "interrupted", retry: true });
    await send({ type: "retry" });
    await sees(() => openBatch(state)?.id === "BAT-002");
  });

  it("says once that a project is gone, and asks no more", async () => {
    await interview();
    compass.gone = true;
    open();
    await sees(() => state.failure);
    expect(state.failure).toMatchObject({ code: "not_found", retry: false });
    expect(send({ type: "say", text: "Hello" })).toBeNull();
    const count = compass.asked.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(compass.asked).toHaveLength(count);
  });

  it("says so too when the project went while the page was open", async () => {
    await interview();
    compass.gone = true;
    await send(answer("BAT-001"));
    await sees(() => state.failure);
    expect(state.failure).toMatchObject({ code: "not_found", retry: false });
  });

  it("does not claim a Brief it could not load", async () => {
    await interview();
    compass.noBrief = true;
    compass.says["a.BAT-001"] = said("p1-a5");
    await send(answer("BAT-001"));
    await sees(() => state.failure);
    expect(state.failure).toMatchObject({ code: "agent_down", retry: true });
    expect(state.brief).toBeNull();
    compass.noBrief = false;
    await send({ type: "retry" });
    await sees(() => state.brief);
    expect(state).toMatchObject({ failure: null, work: null, brief: { version: 9 } });
  });
});

describe("the approval", () => {
  const yes = [{ type: "brief_approved", version: 9, brief_hash: HASH, baseline: "b" }];

  it("names the version and its hash, and is told by Compass", async () => {
    await written();
    compass.says.approve_all = yes;
    expect(await send(approve())).toEqual({ ok: true });
    expect(compass.gates).toMatchObject([{ type: "approve_all", version: 9, brief_hash: HASH }]);
    expect(state.approvals.brief).toMatchObject({ version: 9, hash: HASH });
    expect(send(approve())).toBeNull();
    expect(send({ type: "say", text: "More" })).toBeNull();
    expect(await part?.attach(new File(["x"], "a.txt"))).toMatchObject({ ok: false });
  });

  it("of an old version is refused on the page", async () => {
    await written();
    expect(await send(approve(8, "0".repeat(64)))).toEqual({ ok: true });
    expect(state.refused).toMatchObject({ gate: "brief", reason: "old_version" });
    expect(state.approvals.brief).toBeUndefined();
  });

  it("is never sent a second time by the program", async () => {
    await written();
    compass.faults = ["lost before"];
    const result = await send(approve());
    expect(result).toMatchObject({ ok: false });
    expect(compass.gates).toHaveLength(1);
    expect(state.approvals.brief).toBeUndefined();
    // it arrived, only the answer was lost: the log says so
    compass.says.approve_all = yes;
    compass.faults = ["lost after"];
    expect(await send(approve())).toEqual({ ok: true });
    expect(compass.gates).toHaveLength(2);
    expect(state.approvals.brief?.version).toBe(9);
    open();
    await sees(() => state.approvals.brief);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(compass.gates).toHaveLength(2);
  });
});

describe("the approval page", () => {
  const whole = { ...packageSaved, version: 9, brief_hash: HASH };
  const hashes = object(said("p1-a5").findLast((p) => p.type === "brief_ready")).section_hashes;

  it("is not there for an older conversation, which is approved as before", async () => {
    await written();
    expect(state.package).toBeNull();
    expect(state.brief?.version).toBe(9);
    compass.says.approve_all = [{ type: "brief_approved", version: 9, brief_hash: HASH }];
    await send(approve());
    expect(compass.gates).toMatchObject([{ type: "approve_all", version: 9, brief_hash: HASH }]);
  });

  it("comes with the Brief, and the yes names the version, the hash and every part", async () => {
    compass.package = whole;
    await written();
    await sees(() => state.package);
    expect(state.package?.title).toBe(whole.title);
    expect(state.size).toBe(whole.size);
    compass.says.gate_decision = [{ type: "brief_approved", version: 9, brief_hash: HASH }];
    await send(approve());
    expect(compass.gates).toMatchObject([
      { type: "gate_decision", decision: "approve", version: 9, brief_hash: HASH, section_hashes: hashes },
    ]);
    await sees(() => state.approvals.brief);
  });

  it("sends one touch, then loads the page again", async () => {
    compass.package = whole;
    await written();
    await sees(() => state.package);
    compass.says.package_action = [];
    compass.package = { ...whole, size: "medium", size_from: "user" };
    await send({ type: "package_change", action: "set_size", value: "medium" });
    const touch = compass.asked.find((a) => a.body.type === "package_action");
    expect(touch?.body).toMatchObject({ action: "set_size", value: "medium", target: "", text: "" });
    expect(state.package).toMatchObject({ size: "medium", sizeFrom: "user" });
  });

  it("asks for the long document only when it is opened", async () => {
    compass.package = whole;
    compass.document = "# The app";
    await written();
    expect(compass.asked.some((a) => a.path.endsWith("/document"))).toBe(false);
    expect(await part?.document()).toBe("# The app");
  });
});
