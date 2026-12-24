import { beforeEach, describe, expect, it, vi } from "vitest";

/** The saved projects of a browser: a plain storage that a test can look into. */
class FakeStorage {
  data = new Map<string, string>();
  getItem = (key: string) => this.data.get(key) ?? null;
  setItem = (key: string, value: string) => void this.data.set(key, value);
  removeItem = (key: string) => void this.data.delete(key);
}

let storage: FakeStorage;
beforeEach(() => {
  vi.resetModules();
  storage = new FakeStorage();
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal("document", Object.assign(new EventTarget(), { hidden: false }));
});

const load = async () => {
  const projects = await import("~/session/projects");
  const examples = await import("~/session/examples");
  const seeds = await import("~/session/seeds");
  const standing = await import("~/session/standing");
  const { openProject, openExample } = await import("~/session/open");
  const { CARDS, HOME_CARD } = await import("~/demo/recordings");
  return { ...projects, ...examples, ...seeds, ...standing, openProject, openExample, CARDS, HOME_CARD };
};

describe("starting a project", () => {
  it("an idea of their own is theirs; the closest example plays beside it", async () => {
    const m = await load();
    await m.projectsLoaded();
    const id = m.startProject("  Appointments for our dental clinic  ");
    const project = m.useProjects.getState().projects[id];
    expect(project).toMatchObject({
      idea: "Appointments for our dental clinic",
      recording: "clinic-appointments",
      own: true,
      source: "example",
      commands: [],
    });
    expect(project?.title).not.toBe(m.CARDS.find((c) => c.slug === "clinic-appointments")?.title);
  });

  it("an example's own words are that example, and nothing that fits gives the homepage's", async () => {
    const m = await load();
    await m.projectsLoaded();
    const saved = (id: string) => m.useProjects.getState().projects[id];
    const same = saved(m.startProject(m.HOME_CARD.idea));
    expect(same).toMatchObject({ own: false, title: m.HOME_CARD.title, recording: m.HOME_CARD.slug });
    const other = saved(m.startProject("zzz qqq"));
    expect(other).toMatchObject({ own: true, recording: m.HOME_CARD.slug });
  });
});

describe("saving", () => {
  it("nothing is written before the saved projects are loaded, and they come back", async () => {
    const first = await load();
    await first.projectsLoaded();
    const id = first.startProject("A yoga studio app");
    expect(storage.data.get("mobigen-studio")).toContain(id);

    vi.resetModules();
    const second = await load();
    const before = storage.data.get("mobigen-studio");
    second.startProject("Written too early");
    expect(storage.data.get("mobigen-studio")).toBe(before);
    await second.projectsLoaded();
    expect(second.useProjects.getState().projects[id]?.idea).toBe("A yoga studio app");
  });

  it("the times of a project's commands only grow", async () => {
    const m = await load();
    await m.projectsLoaded();
    const id = m.startProject("A yoga studio app");
    const { command } = m.useProjects.getState();
    const at = Date.now() + 1000;
    const a = command(id, { type: "choose_size", size: "small" }, at);
    const b = command(id, { type: "say", text: "Hello" }, at);
    const c = command(id, { type: "say", text: "Clock went back" }, at - 60_000);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(m.useProjects.getState().projects[id]?.commands.map((x) => x.at)).toEqual([a, b, c]);
  });
});

describe("the examples of a new list", () => {
  it("come once and all together, and stay away once they are deleted", async () => {
    const m = await load();
    await m.projectsLoaded();
    const mine = m.startProject("A yoga studio app");
    const seen: number[] = [];
    m.useProjects.subscribe((s) => seen.push(Object.keys(s.projects).length));
    await Promise.all([m.addExamples(), m.addExamples()]);
    expect(seen).toEqual([5]);
    const list = Object.values(m.useProjects.getState().projects);
    expect(new Set(list.map((p) => p.summary.step)).size).toBeGreaterThan(3);
    for (const p of list) if (p.id !== mine) m.useProjects.getState().remove(p.id);
    vi.resetModules();
    const later = await load();
    await later.addExamples();
    expect(Object.keys(later.useProjects.getState().projects)).toEqual([mine]);
  });

  it("are left for the next visit when they cannot be loaded", async () => {
    vi.doMock("~/demo/recordings/seeds.json", () => {
      throw new Error("offline");
    });
    const m = await load();
    await m.addExamples();
    expect(m.useProjects.getState()).toMatchObject({ seeded: false, projects: {} });
    vi.doUnmock("~/demo/recordings/seeds.json");
    vi.resetModules();
    const later = await load();
    await later.addExamples();
    expect(Object.keys(later.useProjects.getState().projects)).toHaveLength(4);
  });
});

describe("putting the examples away", () => {
  it("takes only the ones nobody has touched, and brings them back", async () => {
    const m = await load();
    await m.addExamples();
    const list = () => Object.values(m.useProjects.getState().projects);
    const taken = list().find((p) => p.recording === "yoga-studio");
    if (!taken) throw new Error("no yoga studio");
    m.useProjects.getState().command(taken.id, { type: "say", text: "Hello" }, Date.now());
    expect(m.putExamplesAway()).toHaveLength(3);
    expect(list().map((p) => p.id)).toEqual([taken.id]);
    // the next visit does not bring them by itself
    await m.addExamples();
    expect(list()).toHaveLength(1);
    await m.bringExamplesBack();
    expect(list()).toHaveLength(5);
    await m.bringExamplesBack();
    expect(list()).toHaveLength(5);
  });
});

describe("where a project stands while nobody looks", () => {
  it("is known as soon as our side begins to work, and holds when its time has come", async () => {
    const m = await load();
    await m.projectsLoaded();
    const project = await m.projectAt("yoga-studio", "brief", 10);
    m.useProjects.getState().add(project);
    const now = () => m.useProjects.getState().projects[project.id] ?? project;
    const session = await m.openProject(project.id);
    const brief = session?.state.brief;
    if (!session || !brief) throw new Error("no Brief");
    await session.send({ type: "approve", gate: "brief", version: brief.version, hash: brief.hash });
    await vi.waitFor(() => expect(now().summary.turn).toBe("mobigen"), 4000);
    session.shut();
    const { ahead } = now();
    expect(ahead?.at).toBeGreaterThan(Date.now());
    expect(m.standing(now(), Date.now()).turn).toBe("mobigen");
    expect(m.nextWaiting({ x: now() }, Date.now())).toBeNull();
    const later = (ahead?.at ?? 0) + 1;
    expect(m.standing(now(), later)).toMatchObject({ step: "research", turn: "you" });
    expect(m.standing(now(), later).line).toMatch(/^Research is in/);
    expect(m.nextWaiting({ x: now() }, later)?.id).toBe(project.id);
    expect(m.lastMove(now(), later)).toBe(ahead?.at);
  });

  it("a name from the list stays, until the project gets a newer one", async () => {
    const m = await load();
    await m.projectsLoaded();
    const id = m.startProject("An app for our dental clinic");
    m.useProjects.getState().update(id, { name: "Teeth" });
    const now = () => m.useProjects.getState().projects[id];
    const session = await m.openProject(id);
    await session?.send({ type: "choose_size", size: "small" });
    await vi.waitFor(() => expect(now()?.summary.size).toBe("small"));
    session?.shut();
    expect(m.nameOf(now() ?? { title: "" })).toBe("Teeth");
    expect(m.nameOf({ title: "Dental clinic" })).toBe("Dental clinic");
  });
});

describe("opening", () => {
  it("keeps the list in step with the open project, and knows what it does not have", async () => {
    const m = await load();
    expect(await m.openProject("nope")).toBeNull();
    expect(await m.openExample("nope")).toBeNull();
    const id = m.startProject(m.HOME_CARD.idea);
    const session = await m.openProject(id);
    expect(session?.state.idea).toBe(m.HOME_CARD.idea);
    await session?.send({ type: "choose_size", size: "small" });
    await vi.waitFor(() => expect(session?.state.size).toBe("small"));
    expect(m.useProjects.getState().projects[id]?.commands).toHaveLength(1);
    expect(m.useProjects.getState().projects[id]?.summary).toMatchObject({
      size: "small",
      turn: "mobigen",
      line: "Reading your idea",
    });
    // the same page again is the same session
    expect(await m.openProject(id)).toBe(session);
    session?.shut();
  });

  it("a project that is already at a step says so in the list", async () => {
    const m = await load();
    await m.projectsLoaded();
    const project = await m.projectAt("table-ordering", "brief", 30);
    m.useProjects.getState().add(project);
    expect(project.summary).toMatchObject({
      step: "brief",
      turn: "you",
      line: "Your Brief is waiting for you",
    });
    const session = await m.openProject(project.id);
    expect(session?.state.step).toBe("brief");
    session?.shut();
  });
});
