import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ask, read } from "~/session/live/http";
import { type Following, follow, TIMES } from "~/session/live/stream";
import type { Link } from "~/session/types";

/** What the browser does to a connection that is given up: reading from it fails. */
const letGo = new WeakMap<Response, () => void>();

/** A connection the test holds in its hand: it says things, ends, or falls silent. */
function connection() {
  let out: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      out = controller;
    },
  });
  const bytes = new TextEncoder();
  const response = new Response(body, { headers: { "content-type": "text/event-stream" } });
  letGo.set(response, () => out.error(new DOMException("given up", "AbortError")));
  return {
    response,
    say: (text: string) => out.enqueue(bytes.encode(text)),
    event: (id: number, data: unknown) =>
      out.enqueue(bytes.encode(`id: ${id}\nevent: x\ndata: ${JSON.stringify(data)}\n\n`)),
    end: () => out.close(),
    break: () => out.error(new Error("reset")),
  };
}

const settle = () => vi.advanceTimersByTimeAsync(0);
let following: Following | null = null;
const asked: string[] = [];
let answers: (() => Response | Promise<Response>)[] = [];

/** A page that can be hidden, as the browser tells it. */
const page = Object.assign(new EventTarget(), { hidden: false });
const look = async (hidden: boolean) => {
  page.hidden = hidden;
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  asked.length = 0;
  answers = [];
  page.hidden = false;
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    asked.push(url);
    const answer = answers.shift();
    if (!answer) throw new TypeError("no network");
    const res = await answer();
    init.signal?.addEventListener("abort", () => letGo.get(res)?.());
    return res;
  });
});

afterEach(() => {
  following?.close();
  following = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function start(after = 0, more?: () => boolean) {
  const got: [number, unknown][] = [];
  const links: Link[] = [];
  following = follow({
    path: "/spec/runs/run_1/events",
    after,
    event: (data, id) => got.push([id, data]),
    link: (link) => links.push(link),
    ...(more ? { more } : {}),
  });
  return { got, links };
}

describe("following an agent", () => {
  it("delivers events in order, also when they come in pieces", async () => {
    const c = connection();
    answers = [() => c.response];
    const { got, links } = start();
    await settle();
    c.event(1, { a: 1 });
    c.say('id: 2\ndata: {"a"');
    await settle();
    expect(got).toEqual([[1, { a: 1 }]]);
    c.say(":2}\n\n");
    await settle();
    expect(got).toEqual([
      [1, { a: 1 }],
      [2, { a: 2 }],
    ]);
    expect(links).toEqual(["connecting", "open"]);
  });

  it("goes on after the last event and never delivers one twice", async () => {
    const a = connection();
    const b = connection();
    answers = [() => a.response, () => b.response];
    const { got, links } = start(4);
    await settle();
    a.event(5, "five");
    a.event(6, "six");
    await settle();
    a.break();
    await vi.advanceTimersByTimeAsync(TIMES.waits[0] ?? 0);
    b.event(6, "six again");
    b.event(7, "seven");
    await settle();
    expect(asked).toEqual([
      "/agents/spec/runs/run_1/events?after=4",
      "/agents/spec/runs/run_1/events?after=6",
    ]);
    expect(got.map(([id]) => id)).toEqual([5, 6, 7]);
    expect(links).toEqual(["connecting", "open", "reconnecting", "open"]);
  });

  it("leaves out what is not an event of ours", async () => {
    const c = connection();
    answers = [() => c.response];
    const { got } = start();
    await settle();
    c.say(': hello\nretry: 3000\n\ndata: {"no":"number"}\n\nid: 1\ndata: not json\n\nid: 2\ndata: 2\n\n');
    await settle();
    expect(got).toEqual([[2, 2]]);
  });

  it("waits longer after each failure, and says when it looks offline", async () => {
    const { links } = start();
    await settle();
    expect(asked).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(asked).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1999);
    expect(asked).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked).toHaveLength(3);
    expect(links.at(-1)).toBe("reconnecting");
    await vi.advanceTimersByTimeAsync(4000);
    expect(links.at(-1)).toBe("offline");
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    // never more often than every half minute after that
    expect(asked.length).toBeLessThan(26);
  });

  it("tries at once when the network is back", async () => {
    start();
    await vi.advanceTimersByTimeAsync(20_000);
    const before = asked.length;
    const c = connection();
    answers = [() => c.response];
    window.dispatchEvent(new Event("online"));
    await settle();
    expect(asked).toHaveLength(before + 1);
  });

  it("replaces a connection that has gone silent, but not one that shows signs of life", async () => {
    const a = connection();
    const b = connection();
    answers = [() => a.response, () => b.response];
    start();
    await settle();
    for (let i = 0; i < 8; i += 1) {
      await vi.advanceTimersByTimeAsync(15_000);
      a.say(": keep-alive\n\n");
    }
    expect(asked).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(TIMES.silent + 1500);
    expect(asked).toHaveLength(2);
  });

  it("rests when the page is hidden for long, and catches up when it is seen again", async () => {
    const a = connection();
    const b = connection();
    answers = [() => a.response, () => b.response];
    const { got } = start();
    await settle();
    a.event(1, 1);
    await look(true);
    for (let i = 0; i < 80; i += 1) {
      await vi.advanceTimersByTimeAsync(10_000);
      try {
        a.say(": keep-alive\n\n");
      } catch {
        // the page let go of it
      }
    }
    expect(asked).toHaveLength(1);
    await look(false);
    b.event(2, 2);
    await settle();
    expect(asked.at(-1)).toBe("/agents/spec/runs/run_1/events?after=1");
    expect(got.map(([id]) => id)).toEqual([1, 2]);
  });

  it("stays connected through a short look at another tab", async () => {
    const c = connection();
    answers = [() => c.response];
    start();
    await settle();
    await look(true);
    await vi.advanceTimersByTimeAsync(30_000);
    await look(false);
    expect(asked).toHaveLength(1);
  });

  it("stops when there is nothing more, and goes on when woken", async () => {
    const a = connection();
    const b = connection();
    answers = [() => a.response, () => b.response];
    let more = true;
    start(0, () => more);
    await settle();
    a.event(1, 1);
    await settle();
    more = false;
    a.end();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(asked).toHaveLength(1);
    more = true;
    following?.wake();
    await settle();
    expect(asked).toEqual([expect.any(String), "/agents/spec/runs/run_1/events?after=1"]);
  });

  it("does not ask again for something that is gone or refused", async () => {
    answers = [() => new Response("{}", { status: 404 })];
    const { links } = start();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(asked).toHaveLength(1);
    expect(links.at(-1)).toBe("offline");
  });

  it("takes a web page for what it is: not an agent", async () => {
    answers = [() => new Response("<html>", { headers: { "content-type": "text/html" } })];
    const { got, links } = start();
    await settle();
    expect(got).toEqual([]);
    expect(links).not.toContain("open");
  });

  it("says nothing after it is closed", async () => {
    const c = connection();
    answers = [() => c.response];
    const { got } = start();
    await settle();
    following?.close();
    try {
      c.event(1, 1);
    } catch {
      // already let go
    }
    await vi.advanceTimersByTimeAsync(120_000);
    expect(got).toEqual([]);
    expect(asked).toHaveLength(1);
  });
});

describe("asking an agent", () => {
  const json =
    (body: unknown, status = 200) =>
    () =>
      new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("asks its own address and hands over the answer", async () => {
    answers = [json({ id: "ses_1" }, 201)];
    expect(await ask("POST", "/compass/sessions", { body: {} })).toEqual({
      ok: true,
      status: 201,
      data: { id: "ses_1" },
    });
    expect(asked).toEqual(["/agents/compass/sessions"]);
  });

  it("never sends something twice by itself", async () => {
    expect(await ask("POST", "/compass/sessions/ses_1/gate", { body: {} })).toMatchObject({
      ok: false,
      code: "offline",
      unsure: true,
    });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(asked).toHaveLength(1);
  });

  it("knows a refusal from a failure that may have arrived", async () => {
    answers = [json({ code: "conflict", message: "Brief changed (version 9)" }, 409)];
    expect(await ask("POST", "/x")).toMatchObject({ code: "conflict", unsure: false, status: 409 });
    answers = [json({ code: "internal", message: "Traceback" }, 500)];
    const broken = await ask("POST", "/x");
    expect(broken).toMatchObject({ code: "agent_down", unsure: true });
    // what programmers write is not shown to people
    expect(!broken.ok && broken.text).not.toContain("Traceback");
  });

  it("does not take the site's own page for an answer", async () => {
    answers = [() => new Response("<!doctype html>", { headers: { "content-type": "text/html" } })];
    expect(await ask("GET", "/status")).toMatchObject({ ok: false, code: "agent_down" });
  });

  it("reads a file's text, and does not take a page for it", async () => {
    answers = [() => new Response("# INDEX", { headers: { "content-type": "text/plain; charset=utf-8" } })];
    expect(await read("/x", { asText: true })).toMatchObject({ ok: true, data: "# INDEX" });
    answers = [() => new Response("<!doctype html>", { headers: { "content-type": "text/html" } })];
    expect(await read("/x", { asText: true })).toMatchObject({ ok: false, code: "agent_down" });
  });

  it("reads again after a failure that may pass, not after a refusal", async () => {
    answers = [json({}, 503), json({ ok: 1 })];
    const reading = read("/x");
    await vi.advanceTimersByTimeAsync(400);
    expect(await reading).toMatchObject({ ok: true, data: { ok: 1 } });
    asked.length = 0;
    answers = [json({}, 404)];
    expect(await read("/x")).toMatchObject({ ok: false, code: "not_found" });
    expect(asked).toHaveLength(1);
  });
});
