import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadRecording } from "~/demo/recordings";
import type { Recording } from "~/demo/recordings/types";
import { cardsOf } from "~/session/answers";
import { playTo } from "~/session/director";
import { emptyState, openBatch, reduce } from "~/session/reducer";
import { lookTransport, replayTransport } from "~/session/replay";
import { Session } from "~/session/session";
import { statusLine, summarize } from "~/session/status";
import { titleFromIdea } from "~/session/title";
import type { StudioEvent, TimedCommand } from "~/session/types";

const T0 = Date.UTC(2026, 11, 23, 9, 0, 0);

/** A page that is only visible or hidden: all the replay connection asks of it. */
class FakePage extends EventTarget {
  hidden = false;
}

let table: Recording;
beforeEach(async () => {
  table = await loadRecording("table-ordering");
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  vi.stubGlobal("document", new FakePage());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(commands: TimedCommand[] = [], startedAt = T0) {
  const saved = [...commands];
  const listeners = new Set<() => void>();
  const transport = replayTransport({
    script: () => ({
      recording: table,
      project: { idea: table.idea, title: table.title, startedAt },
      commands: saved,
    }),
    save: (command, at) => {
      saved.push({ at: Math.max(at, (saved.at(-1)?.at ?? startedAt) + 1), command });
    },
    onChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
  const session = new Session("p1", transport, table);
  const told: StudioEvent[] = [];
  session.onEvents((events) => told.push(...events));
  session.open();
  return { session, told, saved, elsewhere: () => listeners.forEach((l) => void l()) };
}

describe("a recorded example as a connection", () => {
  it("is caught up at once, then events come when their time does", async () => {
    const { session, told } = open();
    expect(session.state.idea).toBe(table.idea);
    expect(session.store.getState()).toMatchObject({ link: "open", mode: "example" });
    await session.send({ type: "choose_size", size: "small" });
    vi.advanceTimersByTime(20);
    expect(session.state.work?.kind).toBe("reading_idea");
    expect(session.state.understood).toBeNull();
    vi.advanceTimersByTime(4000);
    expect(session.state.understood).not.toBeNull();
    expect(openBatch(session.state)).not.toBeNull();
    expect(told.map((e) => e.type)).toContain("questions.asked");
    session.shut();
  });

  it("a project opened again later has moved on, and the old events are not told as news", () => {
    const { startedAt, commands } = playTo(table, table, "brief", T0 - 3_600_000);
    const { session, told } = open(commands, startedAt);
    expect(session.state.step).toBe("brief");
    expect(session.state.brief).not.toBeNull();
    expect(told).toEqual([]);
    session.shut();
  });

  it("opening twice gives every event once; after shutting nothing arrives", async () => {
    const { session } = open();
    session.open();
    await session.send({ type: "choose_size", size: "small" });
    vi.advanceTimersByTime(5000);
    const { seq } = session.state;
    expect(session.state.batches).toHaveLength(1);
    const batch = openBatch(session.state);
    await session.send({ type: "send_answers", batchId: batch?.id ?? "", answers: {} });
    session.shut();
    const after = session.state.seq;
    vi.advanceTimersByTime(60_000);
    expect(session.state.seq).toBe(after);
    // opened again, it goes on from where it was
    session.open();
    expect(session.state.seq).toBeGreaterThan(seq);
    session.shut();
  });

  it("follows a command given in another tab", () => {
    const { session, saved, elsewhere } = open();
    saved.push({ at: T0 + 5, command: { type: "choose_size", size: "small" } });
    vi.advanceTimersByTime(6);
    elsewhere();
    expect(session.state.size).toBe("small");
    session.shut();
  });

  it("a hidden page takes in what it missed when it shows again", async () => {
    const { session } = open();
    await session.send({ type: "choose_size", size: "small" });
    vi.setSystemTime(T0 + 30_000);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(session.state.understood).not.toBeNull();
    session.shut();
  });
});

describe("a finished example", () => {
  it("shows everything and changes nothing", async () => {
    const { startedAt, commands } = playTo(table, table, "end", T0);
    const script = {
      recording: table,
      project: { idea: table.idea, title: table.title, startedAt },
      commands,
    };
    const session = new Session("table-ordering", lookTransport(script), table);
    session.open();
    expect(session.mode).toBe("look");
    expect(session.state.approvals.plan).toBeDefined();
    const before = session.state;
    expect(await session.send({ type: "say", text: "Change it" })).toMatchObject({
      ok: false,
      code: "read_only",
    });
    expect(session.state).toBe(before);
    session.shut();
  });
});

describe("one line about where a project stands", () => {
  it("names what waits, or what is happening, at every step", () => {
    const at = (until: Parameters<typeof playTo>[2]) => {
      const { startedAt, commands } = playTo(table, table, until, T0);
      const { session } = open(commands, startedAt);
      session.shut();
      return session.state;
    };
    expect(summarize(emptyState())).toMatchObject({ turn: "you", line: "Choose how big your app is" });
    const questions = at("questions");
    const n = questions.batches.flatMap(cardsOf).length;
    expect(statusLine(questions)).toBe(`${n} questions are waiting for you`);
    expect(statusLine(at("brief"))).toBe("Your Brief is waiting for you");
    expect(statusLine(at("research"))).toMatch(/^Research is in/);
    expect(summarize(at("plan"))).toMatchObject({
      step: "plan",
      turn: "you",
      line: "Your plan is waiting for you",
      screens: table.plan.screens.filter((s) => s.release === "first").length,
    });
  });

  it("counts what is really done while something runs", () => {
    const s = reduce(emptyState(), [
      { seq: 1, at: T0, type: "work.started", work: "researching", usual: [300, 600] },
      {
        seq: 2,
        at: T0,
        type: "research.planned",
        topics: [
          { id: "a", label: "A", state: "waiting", filled: 0, needed: 2 },
          { id: "b", label: "B", state: "waiting", filled: 0, needed: 1 },
        ],
      },
      {
        seq: 3,
        at: T0,
        type: "research.counts",
        counts: { searches: 3, pages: 2, facts: 1, topicsDone: 1, topicsTotal: 2 },
      },
    ]);
    expect(summarize(s)).toMatchObject({ turn: "mobigen", line: "Checking the web: 1 of 2 topics done" });
  });
});

describe("a project's name from its idea", () => {
  it.each([
    ["Let members book yoga classes and buy passes from their phone", "Let members book yoga classes"],
    ["An app for my dog walkers", "My dog walkers"],
    ["A mobile app where parents see the school bus on a map", "Parents see the school bus"],
    ["inventory", "Inventory"],
    ["   ", "New app"],
  ])("%s", (idea, title) => {
    expect(titleFromIdea(idea)).toBe(title);
  });
});
