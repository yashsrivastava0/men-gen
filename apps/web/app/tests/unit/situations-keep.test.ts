import { beforeEach, describe, expect, it, vi } from "vitest";
import { START } from "~/session/saved";

/** A browser's storage that can be full, or refuse everything. */
class FakeStorage {
  data = new Map<string, string>();
  full = false;
  writes = 0;
  get length() {
    return this.data.size;
  }
  getItem = (key: string) => this.data.get(key) ?? null;
  setItem = (key: string, value: string) => {
    if (this.full) throw new DOMException("no room", "QuotaExceededError");
    this.writes += 1;
    this.data.set(key, value);
  };
  removeItem = (key: string) => void this.data.delete(key);
}

let storage: FakeStorage;
beforeEach(() => {
  vi.resetModules();
  storage = new FakeStorage();
  vi.stubGlobal("localStorage", storage);
});

const load = () => import("~/lib/keep");

describe("saving in this browser", () => {
  it("writes only when something changed, and never before the saved state is loaded", async () => {
    const { keptStorage } = await load();
    let ready = false;
    const kept = keptStorage<{ a: number }>(() => ready);
    kept.setItem("x", { state: { a: 1 }, version: 1 });
    expect(storage.writes).toBe(0);
    ready = true;
    kept.setItem("x", { state: { a: 1 }, version: 1 });
    kept.setItem("x", { state: { a: 1 }, version: 1 });
    expect(storage.writes).toBe(1);
  });

  it("no room: nothing throws, the page can say so, and the next change tries again", async () => {
    const { keptStorage, useKeeping } = await load();
    const kept = keptStorage<{ a: number }>(() => true);
    kept.setItem("x", { state: { a: 1 }, version: 1 });
    storage.full = true;
    expect(() => kept.setItem("x", { state: { a: 2 }, version: 1 })).not.toThrow();
    expect(useKeeping.getState().state).toBe("full");
    storage.full = false;
    kept.setItem("x", { state: { a: 2 }, version: 1 });
    expect(useKeeping.getState().state).toBe("ok");
    expect(storage.data.get("x")).toContain('"a":2');
  });

  it("a browser that keeps nothing is told apart from a full one", async () => {
    const { keptStorage, tryKeeping, useKeeping } = await load();
    vi.stubGlobal(
      "localStorage",
      new Proxy(storage, {
        get: () => {
          throw new DOMException("blocked", "SecurityError");
        },
      }),
    );
    const kept = keptStorage<{ a: number }>(() => true);
    expect(kept.getItem("x")).toBeNull();
    expect(useKeeping.getState().state).toBe("blocked");
    vi.stubGlobal("localStorage", storage);
    expect(tryKeeping()).toBe(true);
    expect(useKeeping.getState().state).toBe("ok");
    expect(storage.data.size).toBe(0);
  });

  it("a text it cannot read is put aside whole, not written over", async () => {
    const { keptStorage, dropAside, useKeeping } = await load();
    storage.data.set("x", '{"state":{"a"');
    const kept = keptStorage<{ a: number }>(() => true);
    expect(kept.getItem("x")).toBeNull();
    kept.setItem("x", { state: { a: 1 }, version: 1 });
    expect(storage.data.get("x-aside")).toBe('{"state":{"a"');
    expect(useKeeping.getState().aside).toBe("x-aside");
    dropAside();
    expect(storage.data.has("x-aside")).toBe(false);
  });

  it("knows when another tab has saved something newer", async () => {
    const { keptStorage } = await load();
    const kept = keptStorage<{ a: number }>(() => true);
    kept.setItem("x", { state: { a: 1 }, version: 1 });
    expect(kept.behind("x")).toBe(false);
    storage.data.set("x", "something else");
    expect(kept.behind("x")).toBe(true);
    void kept.getItem("x");
    expect(kept.behind("x")).toBe(false);
  });
});

describe("projects another version of the site saved", () => {
  const read = async (projects: unknown) =>
    (await import("~/session/saved")).readSaved({ projects, seeded: true });

  it("gets what is missing, and keeps what it does not know", async () => {
    const { projects, seeded, lost } = await read({
      a: { idea: "An app for my yoga studio", recording: "yoga-studio", startedAt: 5, name: "Mine" },
    });
    expect({ seeded, lost }).toEqual({ seeded: true, lost: 0 });
    expect(projects.a).toMatchObject({
      id: "a",
      source: "example",
      recording: "yoga-studio",
      updatedAt: 5,
      commands: [],
      drafts: {},
      say: "",
      summary: START,
      name: "Mine",
    });
    expect(projects.a?.title).not.toBe("");
  });

  it("an example that is gone: the idea stays and begins again beside the closest one", async () => {
    const { projects } = await read({
      a: {
        idea: "Appointments for our dental clinic",
        recording: "long-gone",
        commands: [{ at: 1, command: { type: "choose_size", size: "small" } }],
      },
    });
    expect(projects.a).toMatchObject({ recording: "clinic-appointments", own: true, commands: [] });
  });

  it("drops commands that are none, and counts what holds no idea", async () => {
    const good = { at: 1, command: { type: "choose_size", size: "small" } };
    const { projects, lost } = await read({
      a: { idea: "Yoga", recording: "yoga-studio", commands: [good, null, { at: "x" }, 7] },
      b: null,
      c: { title: "No idea in it" },
    });
    expect(projects.a?.commands).toEqual([good]);
    expect(Object.keys(projects)).toEqual(["a"]);
    expect(lost).toBe(2);
  });

  it("nonsense is an empty list", async () => {
    const { readSaved } = await import("~/session/saved");
    for (const value of [null, undefined, 3, "x", [], { projects: [] }])
      expect(readSaved(value)).toEqual({ projects: {}, seeded: false, lost: 0 });
  });
});
