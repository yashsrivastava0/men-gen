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

  it("what could not be saved is not lost to what is saved", async () => {
    const { keptStorage } = await load();
    const kept = keptStorage<{ a: number }>(() => true);
    kept.setItem("x", { state: { a: 1 }, version: 1 });
    storage.full = true;
    kept.setItem("x", { state: { a: 2 }, version: 1 });
    expect(kept.getItem("x")).toBeNull();
    expect(kept.behind("x")).toBe(false);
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

describe("the sign-in and the typed idea", () => {
  const open = async () => {
    const { useUi } = await import("~/state/ui");
    await useUi.persist.rehydrate();
    return useUi;
  };

  it("nothing is saved before it is loaded, and nonsense is left out", async () => {
    const saved = { draftIdea: "A shop", signedIn: "yes", userName: 7, light: "purple", platform: "android" };
    storage.data.set("mobigen-ui", JSON.stringify({ state: saved, version: 9 }));
    const { useUi } = await import("~/state/ui");
    useUi.getState().setSceneMode("page");
    expect(storage.data.get("mobigen-ui")).toContain("A shop");
    await useUi.persist.rehydrate();
    expect(useUi.getState()).toMatchObject({
      draftIdea: "A shop",
      signedIn: false,
      userName: "",
      light: "day",
      platform: "android",
    });
  });

  it("a tab in the background does not undo what was done in the other one", async () => {
    const ui = await open();
    ui.getState().setDraftIdea("Typed here");
    const other = JSON.parse(storage.data.get("mobigen-ui") ?? "");
    other.state = { ...other.state, signedIn: true, userName: "Asha", draftIdea: "Typed there" };
    storage.data.set("mobigen-ui", JSON.stringify(other));
    ui.getState().setSceneMode("workspace");
    expect(storage.data.get("mobigen-ui")).toContain("Typed there");
    await ui.persist.rehydrate();
    expect(ui.getState()).toMatchObject({ signedIn: true, draftIdea: "Typed there" });
  });

  it("a full storage does not stop someone from typing", async () => {
    const ui = await open();
    storage.full = true;
    expect(() => ui.getState().setDraftIdea("Still typing")).not.toThrow();
    expect(ui.getState().draftIdea).toBe("Still typing");
  });
});

describe("the list of projects", () => {
  const project = (id: string, over: object = {}) => ({
    id,
    source: "example",
    recording: "yoga-studio",
    own: true,
    idea: "Yoga",
    title: "Yoga",
    startedAt: 1,
    updatedAt: 1,
    commands: [],
    drafts: {},
    say: "",
    seen: { seq: 0, at: 1 },
    summary: START,
    ...over,
  });
  const save = (projects: object, version = 1) =>
    storage.data.set("mobigen-studio", JSON.stringify({ state: { projects, seeded: true }, version }));
  const open = async () => {
    const { projectsLoaded, useProjects } = await import("~/session/projects");
    await projectsLoaded();
    return useProjects;
  };
  const inStorage = () => JSON.parse(storage.data.get("mobigen-studio") ?? "{}").state.projects;

  it("another version of the format: the projects are still there, and stay", async () => {
    save({ a: project("a") }, 7);
    const list = await open();
    expect(Object.keys(list.getState().projects)).toEqual(["a"]);
    list.getState().update("a", { say: "Hello" });
    expect(inStorage().a.say).toBe("Hello");
  });

  it("a full storage: what is typed stays on the page, what was saved stays saved", async () => {
    save({ a: project("a", { say: "Before" }) });
    const list = await open();
    const { useKeeping } = await load();
    storage.full = true;
    list.getState().update("a", { say: "After" });
    expect(list.getState().projects.a?.say).toBe("After");
    expect(inStorage().a.say).toBe("Before");
    expect(useKeeping.getState().state).toBe("full");
    storage.full = false;
    list.getState().update("a", { say: "After that" });
    expect(inStorage().a.say).toBe("After that");
  });

  it("a change does not write over what another tab saved a moment ago", async () => {
    save({ a: project("a"), b: project("b") });
    const list = await open();
    save({ a: project("a", { say: "Typed there" }), c: project("c") });
    list.getState().command("a", { type: "choose_size", size: "small" }, 5);
    expect(Object.keys(inStorage())).toEqual(["a", "c"]);
    expect(inStorage().a).toMatchObject({ say: "Typed there", commands: [{ at: 5 }] });
  });

  it("projects it cannot read are put aside before the list is saved again", async () => {
    save({ a: project("a"), b: { title: "No idea" } });
    const list = await open();
    list.getState().update("a", { say: "x" });
    expect(Object.keys(inStorage())).toEqual(["a"]);
    expect(storage.data.get("mobigen-studio-aside")).toContain("No idea");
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

  it("a project with every field comes back unchanged", async () => {
    const summary = {
      step: "plan",
      turn: "you",
      line: "Your plan is waiting for you",
      size: "medium",
      screens: 14,
      look: "calm",
      screen: "home",
      reveal: 2,
      phones: 2,
      webs: 1,
    };
    const full = {
      id: "a",
      source: "example",
      recording: "yoga-studio",
      own: true,
      seeded: true,
      idea: "An app for my yoga studio",
      title: "Sunrise Yoga",
      name: "My studio",
      startedAt: 5,
      updatedAt: 9,
      commands: [{ at: 6, command: { type: "choose_size", size: "small" } }],
      drafts: { q1: { kind: "decide" } },
      say: "Typed, not sent",
      looked: ["classes"],
      seen: { seq: 12, at: 8 },
      summary,
      ahead: { at: 20, summary: { ...summary, turn: "done" } },
      live: { compass: "ses_1" },
    };
    expect((await read({ a: full })).projects.a).toEqual(full);
    const live = { ...full, source: "live", recording: "" };
    expect((await read({ a: live })).projects.a).toEqual(live);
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
