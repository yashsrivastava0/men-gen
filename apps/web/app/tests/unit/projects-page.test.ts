import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { actionOf, type Entry, listing, matches, meaningOf, waitingText } from "~/components/projects/list";
import { devicesOf, EMPTY_SCREEN, otherScreens, pictureOf } from "~/components/projects/picture";
import { newsOf, nextNews } from "~/components/projects/turns";
import type { SavedProject } from "~/session/projects";
import type { ProjectSummary } from "~/session/status";
import { STEPS } from "~/session/types";

const NOW = 1_800_000_000_000;
const MIN = 60_000;

const summary = (patch: Partial<ProjectSummary> = {}): ProjectSummary => ({
  step: "brief",
  turn: "you",
  line: "Your Brief is waiting for you",
  size: "small",
  screens: 12,
  ...patch,
});
const project = (id: string, minutesAgo: number, patch: Partial<SavedProject> = {}): SavedProject =>
  ({
    id,
    title: `Project ${id}`,
    idea: "An app",
    recording: "clinic-appointments",
    source: "example",
    startedAt: NOW - 90 * MIN,
    updatedAt: NOW - minutesAgo * MIN,
    commands: [],
    seen: { step: "brief", at: NOW - minutesAgo * MIN },
    summary: summary(),
    ...patch,
  }) as SavedProject;
const list = (...projects: SavedProject[]) => Object.fromEntries(projects.map((p) => [p.id, p]));
const ids = (entries: Entry[]) => entries.map((e) => e.project.id);

describe("what the projects page puts where", () => {
  it("puts the newest project that waits first, and the others by whose turn it is", () => {
    const at = listing(
      list(
        project("old", 500),
        project("work", 1, { summary: summary({ turn: "mobigen", step: "plan" }) }),
        project("new", 10),
        project("done", 2, { summary: summary({ turn: "done", step: "build" }) }),
      ),
      [],
      NOW,
    );
    expect(at.next?.project.id).toBe("new");
    expect(ids(at.groups.you)).toEqual(["old"]);
    expect(ids(at.groups.mobigen)).toEqual(["work"]);
    expect(ids(at.groups.done)).toEqual(["done"]);
    expect(at.count).toBe(4);
  });

  it("shows what we work on when nothing waits, and nothing when all is finished", () => {
    const work = project("work", 1, { summary: summary({ turn: "mobigen" }) });
    const done = project("done", 1, { summary: summary({ turn: "done" }) });
    expect(listing(list(work, done), [], NOW).next?.project.id).toBe("work");
    expect(listing(list(done), [], NOW).next).toBeNull();
  });

  it("knows that a closed project has gone on by itself", () => {
    const p = project("a", 30, {
      summary: summary({ turn: "mobigen", step: "research" }),
      ahead: { at: NOW - MIN, summary: summary({ step: "research" }) },
    });
    expect(listing(list(p), [], NOW).next?.summary.turn).toBe("you");
    expect(listing(list(p), [], NOW - 5 * MIN).next?.summary.turn).toBe("mobigen");
  });

  it("keeps the untouched examples apart, from small to large", () => {
    const at = listing(
      list(
        project("l", 1, { seeded: true, summary: summary({ size: "large", screens: 107 }) }),
        project("s", 9, { seeded: true }),
        project("m", 5, { seeded: true, summary: summary({ size: "medium", screens: 28 }) }),
      ),
      [],
      NOW,
    );
    expect(ids(at.examples)).toEqual(["s", "m", "l"]);
    expect(at.next).toBeNull();
    expect(at.count).toBe(0);
  });

  it("keeps the place of a deleted project, but never as the first one", () => {
    const at = listing(list(project("a", 20)), [project("b", 1), project("a", 20)], NOW);
    expect(at.next?.project.id).toBe("a");
    expect(at.groups.you.map((e) => [e.project.id, e.gone])).toEqual([["b", true]]);
    expect(at.count).toBe(1);
  });
});

describe("the words", () => {
  it("has a button and a sentence for every step and turn", () => {
    for (const step of STEPS)
      for (const turn of ["you", "mobigen", "done"] as const)
        for (const failed of [undefined, true] as const) {
          const s = summary({ step, turn, ...(failed ? { failed } : {}) });
          expect(actionOf(s)).toMatch(/^[A-Z][^.!]+$/);
          expect(meaningOf(s)).toMatch(/^[A-Z][^!]+\.$/);
          expect(`${actionOf(s)} ${meaningOf(s)}`).not.toMatch(/app is ready/i);
        }
    // nothing asks for a size before the questions
    const { size: _, ...unsized } = summary({ step: "questions" });
    expect(actionOf(unsized as ProjectSummary)).toBe("Answer the questions");
  });

  it("counts what waits", () => {
    expect([0, 1, 4].map(waitingText)).toEqual([
      "Nothing is waiting for you",
      "1 project is waiting for you",
      "4 projects are waiting for you",
    ]);
  });

  it("finds a project by its name, its idea or what it waits for, in any script", () => {
    const e: Entry = {
      project: project("a", 1, { name: "Café São João", idea: "Orders for the नाशिक मंडी" }),
      summary: summary(),
    };
    for (const q of ["cafe", "sao joao", "SÃO", "brief cafe", "मंडी", " orders ", ""])
      expect(matches(e, q), q).toBe(true);
    for (const q of ["clinic", "cafe plan"]) expect(matches(e, q), q).toBe(false);
  });
});

describe("a project's picture", () => {
  it("differs by size: one phone, a row of phones, phones before pages", () => {
    const kinds = (s: Partial<ProjectSummary>) =>
      devicesOf(summary(s))
        .map((d) => d.kind[0])
        .sort()
        .join("");
    expect(kinds({ size: "small" })).toBe("p");
    expect(kinds({ size: "medium" })).toBe("ppp");
    expect(kinds({ size: "large" })).toBe("ppwww");
    expect(kinds({ size: "large", phones: 1, webs: 1 })).toBe("pw");
    for (const size of ["small", "medium", "large"] as const)
      expect(devicesOf(summary({ size })).filter((d) => d.main)).toHaveLength(1);
  });

  it("draws the other devices only when the plan has their screens", () => {
    const p = project("a", 1);
    expect(otherScreens(pictureOf(p, summary({ step: "brief" })))).toEqual([EMPTY_SCREEN]);
    expect(otherScreens(pictureOf(p, summary({ step: "plan" }))).length).toBeGreaterThan(1);
  });

  it("shows only what is decided while the questions run", () => {
    const p = project("a", 1);
    expect(pictureOf(p, summary({ step: "questions", reveal: 2 })).reveal).toBe(2);
    expect(pictureOf(p, summary({ step: "brief" })).reveal).toBeUndefined();
  });
});

describe("what is worth telling", () => {
  const work = project("a", 5, { summary: summary({ turn: "mobigen", step: "research" }) });

  it("tells when a turn passes from us to the person, once", () => {
    const first = newsOf(list(work), new Map(), NOW);
    expect(first.news).toEqual([]);
    const second = newsOf(list({ ...work, name: "Clinic", summary: summary() }), first.turns, NOW);
    expect(second.news).toEqual([
      { id: "a", name: "Clinic", line: "Your Brief is waiting for you", href: "/app/p/a/brief" },
    ]);
    expect(newsOf(list({ ...work, summary: summary() }), second.turns, NOW).news).toEqual([]);
  });

  it("is quiet about new projects and about what the person did", () => {
    expect(newsOf(list(project("b", 1)), new Map(), NOW).news).toEqual([]);
    const { turns } = newsOf(list(project("b", 1)), new Map(), NOW);
    const done = project("b", 0, { summary: summary({ turn: "done" }) });
    expect(newsOf(list(done), turns, NOW).news).toEqual([]);
  });

  it("knows when a closed project comes to the person by itself", () => {
    const later = { ...work, ahead: { at: NOW + 3 * MIN, summary: summary() } };
    const sooner = { ...work, id: "b", ahead: { at: NOW + MIN, summary: summary() } };
    expect(nextNews(list(later, sooner), NOW)).toBe(NOW + MIN);
    expect(nextNews(list(later, sooner), NOW + 2 * MIN)).toBe(NOW + 3 * MIN);
    expect(nextNews(list(work), NOW)).toBeNull();
    const { turns } = newsOf(list(later), new Map(), NOW);
    expect(newsOf(list(later), turns, NOW + 3 * MIN).news).toHaveLength(1);
  });
});

describe("the browser's messages", () => {
  const shown: { title: string; options: NotificationOptions }[] = [];
  let answer: NotificationPermission = "granted";
  class FakeNotification {
    static permission: NotificationPermission = "default";
    static async requestPermission() {
      FakeNotification.permission = answer;
      return answer;
    }
    onclick: (() => void) | null = null;
    constructor(title: string, options: NotificationOptions) {
      shown.push({ title, options });
    }
    close() {}
  }
  const load = async (visible: boolean) => {
    vi.resetModules();
    vi.stubGlobal("window", { isSecureContext: true, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("navigator", { userAgent: "Mac" });
    vi.stubGlobal("document", {
      visibilityState: visible ? "visible" : "hidden",
      hasFocus: () => visible,
    });
    vi.stubGlobal("Notification", FakeNotification);
    const notify = await import("~/lib/notify");
    const { useUi } = await import("~/state/ui");
    return { ...notify, useUi };
  };
  const message = { about: "a", title: "Clinic", text: "Your Brief is waiting for you", onOpen() {} };

  beforeEach(() => {
    shown.length = 0;
    FakeNotification.permission = "default";
    answer = "granted";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("says nothing before the person asked for it", async () => {
    const { tell } = await load(false);
    FakeNotification.permission = "granted";
    expect(tell(message)).toBe(false);
  });

  it("tells after a yes, without a sound, and only when the person is elsewhere", async () => {
    const away = await load(false);
    await away.startTelling();
    expect(away.useUi.getState().tellMe).toBe(true);
    expect(away.tell(message)).toBe(true);
    expect(shown).toEqual([
      { title: "Clinic", options: expect.objectContaining({ tag: "a", silent: true }) },
    ]);
    const here = await load(true);
    await here.startTelling();
    expect(here.tell(message)).toBe(false);
  });

  it("keeps a no as blocked and a closed question as not switched on", async () => {
    answer = "denied";
    const blocked = await load(false);
    await blocked.startTelling();
    expect(blocked.useUi.getState().tellMe).toBe(true);
    expect(blocked.tell(message)).toBe(false);
    FakeNotification.permission = "default";
    answer = "default";
    const left = await load(false);
    await left.startTelling();
    expect(left.useUi.getState().tellMe).toBe(false);
  });
});
