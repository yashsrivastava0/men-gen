import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* Who answers a new project: our agents where there are any, else the closest example. */

class FakeStorage {
  data = new Map<string, string>();
  getItem = (key: string) => this.data.get(key) ?? null;
  setItem = (key: string, value: string) => void this.data.set(key, value);
  removeItem = (key: string) => void this.data.delete(key);
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

let asked: string[];
let compass: "up" | "down";
const answer = async (url: string, init: RequestInit = {}) => {
  asked.push(`${init.method ?? "GET"} ${url.split("?")[0]}`);
  if (url === "/agents/status") return json({ compass: compass === "up", spec: true, research: false });
  if (compass === "down") return json({ code: "agent_down" }, 502);
  if (url === "/agents/compass/sessions") return json({ id: `ses_${asked.length}` });
  if (url.includes("/history")) return json({ items: [], next_after_idx: null });
  if (url.includes("/stream"))
    return new Response(new ReadableStream(), { headers: { "content-type": "text/event-stream" } });
  return json({ accepted: true });
};

/** The page as the server gave it: with our agents behind it, or as plain files. */
const servedBy = (...names: string[]) =>
  vi
    .spyOn(performance, "getEntriesByType")
    .mockReturnValue([{ serverTiming: names.map((name) => ({ name })) } as unknown as PerformanceEntry]);

beforeEach(() => {
  vi.resetModules();
  asked = [];
  compass = "up";
  vi.stubGlobal("localStorage", new FakeStorage());
  vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal("document", Object.assign(new EventTarget(), { hidden: false }));
  vi.stubGlobal("fetch", answer);
  servedBy("agents");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const load = async () => {
  const projects = await import("~/session/projects");
  const { openProject } = await import("~/session/open");
  const { HOME_CARD } = await import("~/demo/recordings");
  await projects.projectsLoaded();
  const saved = (id: string) => projects.useProjects.getState().projects[id];
  return { ...projects, openProject, HOME_CARD, saved };
};
const IDEA = "An app for our beekeeping club";

describe("a new project", () => {
  it("with an idea of one's own is a conversation with Compass, begun once", async () => {
    const m = await load();
    const id = m.startProject(IDEA);
    expect(m.saved(id)?.source).toBe("live");
    const [one, two] = await Promise.all([m.openProject(id), m.openProject(id)]);
    expect(one).toBe(two);
    expect(one).toMatchObject({ mode: "live", recording: null });
    expect(one?.state.idea).toBe(IDEA);
    expect(asked.filter((a) => a === "POST /agents/compass/sessions")).toHaveLength(1);
    expect(m.saved(id)?.live?.compass).toMatch(/^ses_/);
    expect(m.saved(id)?.summary.line).toBe("Choose how big your app is");
    one?.shut();
  });

  it("from an example is that example", async () => {
    const m = await load();
    expect(m.saved(m.startProject(m.HOME_CARD.idea))?.source).toBe("example");
    expect(m.saved(m.startProject(IDEA, m.HOME_CARD.slug))?.source).toBe("example");
  });

  it("plays the closest example when Compass does not run", async () => {
    compass = "down";
    const m = await load();
    const id = m.startProject(IDEA);
    const session = await m.openProject(id);
    expect(session?.mode).toBe("example");
    expect(m.saved(id)).toMatchObject({ source: "example", own: true });
    expect(asked.filter((a) => a.startsWith("POST"))).toEqual([]);
    session?.shut();
  });

  it("asks nobody on the finished site, which is only files", async () => {
    servedBy();
    const m = await load();
    const id = m.startProject(IDEA);
    expect(m.saved(id)?.source).toBe("example");
    const session = await m.openProject(id);
    expect(asked).toEqual([]);
    session?.shut();
  });
});

describe("a project that has begun", () => {
  it("stays with our agents when they do not answer", async () => {
    const m = await load();
    const id = m.startProject(IDEA);
    (await m.openProject(id))?.shut();
    vi.resetModules();
    compass = "down";
    const later = await load();
    const session = await later.openProject(id);
    expect(session?.mode).toBe("live");
    expect(session?.state.idea).toBe(IDEA);
    expect(session?.store.getState().link).not.toBe("open");
    expect(later.saved(id)?.source).toBe("live");
    session?.shut();
  });

  it("does not open over the one the person has gone on to", async () => {
    const m = await load();
    const first = m.startProject(IDEA);
    const second = m.startProject("An app for our choir");
    const [gone, here] = await Promise.all([m.openProject(first), m.openProject(second)]);
    expect(gone).toBeNull();
    expect(here?.id).toBe(second);
    here?.shut();
  });
});
