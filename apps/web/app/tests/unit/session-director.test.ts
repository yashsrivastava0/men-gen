import { beforeAll, describe, expect, it } from "vitest";
import { CARDS, loadRecording } from "~/demo/recordings";
import type { Recording } from "~/demo/recordings/types";
import { cardsOf } from "~/session/answers";
import { direct, pieces, playTo, type Script, type Until } from "~/session/director";
import { emptyState, gateTarget, openBatch, reduce, turnOf } from "~/session/reducer";
import type { ProjectState, StudioCommand, StudioEvent, TimedCommand } from "~/session/types";

const T0 = Date.UTC(2026, 11, 23, 9, 0, 0);
let table: Recording;

beforeAll(async () => {
  table = await loadRecording("table-ordering");
});

/** A project someone drives by hand: give a command, let time pass, look at the state. */
class Drive {
  commands: TimedCommand[] = [];
  now = T0;
  constructor(
    readonly recording: Recording,
    readonly project: Partial<Script["project"]> = {},
  ) {}
  log(): StudioEvent[] {
    return direct({
      recording: this.recording,
      project: { idea: this.recording.idea, title: this.recording.title, startedAt: T0, ...this.project },
      commands: this.commands,
    });
  }
  state(at = this.now): ProjectState {
    return reduce(
      emptyState(),
      this.log().filter((e) => e.at <= at),
    );
  }
  do(command: StudioCommand): this {
    this.now += 1;
    this.commands.push({ at: this.now, command });
    return this;
  }
  wait(ms: number): this {
    this.now += ms;
    return this;
  }
  /** Until nothing more would happen by itself. */
  settle(): this {
    this.now = Math.max(this.now, this.log().at(-1)?.at ?? 0);
    return this;
  }
  answerAll(decideRest = false): this {
    for (let i = 0; i < 20; i++) {
      const batch = openBatch(this.settle().state());
      if (!batch) return this;
      const answers = Object.fromEntries(
        cardsOf(batch).map((c) => [
          c.id,
          this.recording.interview.answers[c.id] ?? { kind: "decide" as const },
        ]),
      );
      this.do({ type: "send_answers", batchId: batch.id, answers: decideRest ? {} : answers, decideRest });
    }
    return this;
  }
  approve(gate: "brief" | "plan" | "look"): this {
    const target = gateTarget(this.settle().state(), gate);
    if (!target) throw new Error(`nothing to approve at ${gate}`);
    return this.do({ type: "approve", gate, ...target });
  }
}

describe("a project from the idea to the plan", () => {
  it("goes through every step, and only by the person's own commands", () => {
    const d = new Drive(table);
    expect(d.settle().state()).toMatchObject({ step: "questions", size: null, work: null });
    expect(turnOf(d.state())).toBe("you");

    d.do({ type: "choose_size", size: "small" });
    expect(d.state().work?.kind).toBe("reading_idea");
    expect(turnOf(d.state())).toBe("mobigen");
    d.settle();
    expect(d.state().understood?.items.length).toBeGreaterThan(0);
    expect(openBatch(d.state())).not.toBeNull();

    d.answerAll();
    expect(d.state().step).toBe("brief");
    expect(d.state().brief?.version).toBe(1);
    expect(d.state().research).toBeNull();

    d.approve("brief").settle();
    expect(d.state().step).toBe("research");
    expect(d.state().research?.status).toBe("finished");
    expect(d.state().plan).toBeNull();

    d.do({ type: "write_plan" }).settle();
    expect(d.state().step).toBe("plan");
    expect(d.state().plan?.doc?.screens.length).toBe(table.plan.screens.length);
    expect(d.state().approvals.plan).toBeUndefined();

    d.approve("plan").settle();
    expect(d.state().approvals.plan?.hash).toBe(d.state().plan?.doc?.hash);
    expect(d.state().step).toBe("build");
  });

  it("asks each question once and never says it asked more than it did", () => {
    const d = new Drive(table).do({ type: "choose_size", size: "small" }).answerAll();
    const s = d.state();
    const ids = s.batches.flatMap(cardsOf).map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(s.answers).sort()).toEqual([...ids].sort());
    for (const b of s.batches) expect(b.sentAt).not.toBeNull();
  });

  it("a second answer to a batch already sent changes nothing", () => {
    const d = new Drive(table).do({ type: "choose_size", size: "small" }).settle();
    const batch = openBatch(d.state());
    d.do({ type: "send_answers", batchId: batch?.id ?? "", answers: {} });
    const before = d.log().length;
    d.do({ type: "send_answers", batchId: batch?.id ?? "", answers: {} });
    expect(d.log().length).toBe(before);
  });
});

describe("time", () => {
  it("a new command never changes what already happened", () => {
    const d = new Drive(table)
      .do({ type: "choose_size", size: "small" })
      .answerAll()
      .approve("brief")
      .wait(9000);
    const before = d.log().filter((e) => e.at <= d.now);
    const seen = JSON.stringify(before);
    d.do({ type: "stop" });
    expect(JSON.stringify(d.log().slice(0, before.length))).toBe(seen);
    d.do({ type: "write_plan" }).wait(5000).do({ type: "say", text: "Add a tip" });
    expect(JSON.stringify(d.log().slice(0, before.length))).toBe(seen);
  });

  it("the log only grows: numbers without gaps, times that never go back", () => {
    const { startedAt, commands } = playTo(table, table, "end", T0);
    const log = direct({
      recording: table,
      project: { idea: table.idea, title: table.title, startedAt },
      commands,
    });
    log.forEach((e, i) => {
      expect(e.seq).toBe(i + 1);
      if (i > 0) expect(e.at).toBeGreaterThanOrEqual(log[i - 1]?.at ?? 0);
    });
  });

  it("research can be stopped, and keeps only what was checked", () => {
    const d = new Drive(table).do({ type: "choose_size", size: "small" }).answerAll().approve("brief");
    d.wait(11_000).do({ type: "stop" }).settle();
    const r = d.state().research;
    expect(r?.status).toBe("partial");
    expect(d.state().work).toBeNull();
    expect(r?.facts.every((f) => f.state !== "checking")).toBe(true);
    expect(r?.topics.every((t) => t.state !== "waiting" && t.state !== "checking")).toBe(true);
    // what only a whole run can tell is not claimed
    expect(r?.result).toMatchObject({ conflicts: [], gaps: [], seconds: 0 });
    // the plan can go on from it
    d.do({ type: "write_plan" }).settle();
    expect(d.state().plan?.doc).not.toBeNull();
  });

  it("the plan can be stopped and go on where it was", () => {
    const d = new Drive(table)
      .do({ type: "choose_size", size: "small" })
      .answerAll()
      .approve("brief")
      .settle();
    d.do({ type: "write_plan" }).wait(8000).do({ type: "stop" });
    const written = d.state().plan?.written.length ?? 0;
    expect(d.state().work?.stopped).toBe(true);
    d.wait(60_000);
    expect(d.state().plan?.written.length).toBe(written);
    d.do({ type: "resume" }).settle();
    expect(d.state().work).toBeNull();
    expect(d.state().plan?.doc?.screens.length).toBe(table.plan.screens.length);
  });

  it("skipping shows the same result at once", () => {
    const base = new Drive(table).do({ type: "choose_size", size: "small" }).answerAll().approve("brief");
    const slow = new Drive(table);
    slow.commands = [...base.commands];
    slow.now = base.now;
    slow.settle();
    base.wait(4000).do({ type: "skip" });
    const strip = (s: ProjectState) => ({
      topics: s.research?.topics,
      facts: s.research?.facts,
      result: s.research?.result,
    });
    expect(strip(base.state())).toEqual(strip(slow.state()));
  });
});

describe("the Brief", () => {
  const ready = () => new Drive(table).do({ type: "choose_size", size: "small" }).answerAll();

  it("shows the person's own answers, and marks what we assumed", () => {
    const d = new Drive(table).do({ type: "choose_size", size: "small" }).settle();
    const first = openBatch(d.state());
    const [a, b] = first ? cardsOf(first) : [];
    d.do({
      type: "send_answers",
      batchId: first?.id ?? "",
      answers: {
        [a?.id ?? ""]: { kind: "picks", ids: [], text: "Hotel guests too" },
        [b?.id ?? ""]: { kind: "decide" },
      },
      decideRest: true,
    }).settle();
    const rows = d.state().brief?.sections.flatMap((s) => s.rows) ?? [];
    const own = rows.find((r) => r.cardId === a?.id);
    expect(own).toMatchObject({ value: "Hotel guests too", source: "you" });
    expect(rows.find((r) => r.cardId === b?.id)?.source).toBe("assumed");
    expect(d.state().brief?.assumptions.some((x) => x.id === `answer-${b?.id}`)).toBe(true);
    expect(d.state().batches.at(-1)?.decidedRest).toBe(true);
  });

  it("every change makes a new version with a new hash, and undo goes back", () => {
    const d = ready();
    const v1 = d.settle().state().brief;
    const row = v1?.sections[0]?.rows[0];
    d.do({ type: "edit_row", rowId: row?.id ?? "", value: "Guests order without waiting" }).settle();
    const v2 = d.state().brief;
    expect(v2?.version).toBe(2);
    expect(v2?.hash).not.toBe(v1?.hash);
    expect(v2?.sections[0]?.rows[0]).toMatchObject({
      value: "Guests order without waiting",
      source: "you",
      changed: true,
    });
    d.do({ type: "undo" }).settle();
    const v3 = d.state().brief;
    expect(v3?.version).toBe(3);
    expect(v3?.sections[0]?.rows[0]?.value).toBe(row?.value);
    expect(
      d
        .state()
        .versions.filter((v) => v.doc === "brief")
        .map((v) => v.version),
    ).toEqual([1, 2, 3]);
  });

  it("a correction shows everywhere, until a later answer to the same thing", () => {
    const d = new Drive(table).do({ type: "choose_size", size: "small" }).settle();
    const soFar = (id: string) => d.state().soFar.find((r) => r.id === id);
    d.do({ type: "correct", id: "name", value: "Olive & Thyme" });
    d.do({ type: "correct", id: "for", value: "Hotel guests" });
    expect(d.state().title).toBe("Olive & Thyme");
    expect(soFar("name")).toMatchObject({ value: "Olive & Thyme", source: "you" });
    expect(soFar("for")).toMatchObject({ value: "Hotel guests" });
    d.answerAll();
    expect(soFar("for")?.value).toBe("Guests at the table");
    expect(d.settle().state().brief?.title).toBe("Olive & Thyme");
  });

  it("keeping an assumption is not a change; changing one is", () => {
    const d = ready();
    const a = d.settle().state().brief?.assumptions[0];
    const hash = d.state().brief?.hash;
    d.do({ type: "decide_assumption", id: a?.id ?? "", decision: "keep" }).settle();
    expect(d.state().brief?.assumptions[0]?.decision).toBe("keep");
    expect(d.state().brief?.hash).toBe(hash);
    d.do({ type: "decide_assumption", id: a?.id ?? "", decision: "change", value: "Two owners" }).settle();
    expect(d.state().brief?.assumptions[0]).toMatchObject({ decision: "change", value: "Two owners" });
    expect(d.state().brief?.hash).not.toBe(hash);
  });

  it("its head says the same as its lines, in every example that has them", async () => {
    for (const { slug } of CARDS) {
      const recording = await loadRecording(slug);
      const d = new Drive(recording).do({ type: "choose_size", size: recording.size }).answerAll();
      const before = d.settle().state();
      const rows = before.brief?.sections.flatMap((s) => s.rows) ?? [];
      const line = rows.find((r) => r.id === "idea.1");
      expect(line?.label, slug).toBe("In one line");
      d.do({ type: "edit_row", rowId: "idea.1", value: "One short sentence" }).settle();
      expect(d.state().brief?.oneLine, slug).toBe("One short sentence");
      const name = rows.find((r) => r.label === "Name");
      if (!name) continue;
      d.do({ type: "edit_row", rowId: name.id, value: "Olive & Thyme" }).settle();
      expect([d.state().brief?.title, d.state().title], slug).toEqual(["Olive & Thyme", "Olive & Thyme"]);
      d.do({ type: "undo" }).settle();
      expect([d.state().brief?.title, d.state().title], slug).toEqual([before.brief?.title, before.title]);
      expect(d.state().brief?.oneLine, slug).toBe("One short sentence");
    }
  });

  it("an answer left to us can be changed under Please check, and its line says so", () => {
    const d = new Drive(table).do({ type: "choose_size", size: "small" }).answerAll(true);
    const { brief } = d.settle().state();
    const row = brief?.sections
      .flatMap((s) => s.rows)
      .find((r) => r.cardId && brief.assumptions.some((a) => a.id === `answer-${r.cardId}`));
    const id = `answer-${row?.cardId}`;
    d.do({ type: "decide_assumption", id, decision: "change", value: "Only hotel guests" }).settle();
    const now = d
      .state()
      .brief?.sections.flatMap((s) => s.rows)
      .find((r) => r.id === row?.id);
    expect(now).toMatchObject({ value: "Only hotel guests", source: "you", changed: true });
  });

  it("an old version cannot be approved", () => {
    const d = ready();
    const old = gateTarget(d.settle().state(), "brief");
    d.do({ type: "say", text: "Add a kids' menu" }).settle();
    d.do({ type: "approve", gate: "brief", version: old?.version ?? 0, hash: old?.hash ?? "" }).settle();
    expect(d.state().approvals.brief).toBeUndefined();
    expect(d.state().refused).toMatchObject({ gate: "brief", reason: "old_version" });
    expect(d.state().research).toBeNull();
    d.approve("brief");
    expect(d.state().approvals.brief?.version).toBe(2);
    expect(d.state().refused).toBeNull();
  });

  it("nothing can be approved while it is being changed, and nothing changes after approval", () => {
    const d = ready();
    const target = gateTarget(d.settle().state(), "brief");
    d.do({ type: "say", text: "One more thing" });
    d.do({ type: "approve", gate: "brief", version: target?.version ?? 0, hash: target?.hash ?? "" });
    expect(d.state().refused?.reason).toBe("not_ready");
    d.approve("brief").settle();
    const approved = d.state().brief;
    d.do({ type: "edit_row", rowId: approved?.sections[0]?.rows[0]?.id ?? "", value: "No" }).settle();
    d.do({ type: "undo" }).settle();
    expect(d.state().brief).toEqual(approved);
  });
});

describe("the plan", () => {
  it("leaves out what the person said no to, and keeps what they asked for", () => {
    const d = new Drive(table)
      .do({ type: "choose_size", size: "small" })
      .answerAll()
      .approve("brief")
      .settle();
    const change = d.state().research?.result?.changes[0];
    expect(change).toBeDefined();
    d.do({ type: "decide_change", id: change?.id ?? "", decision: "leave" });
    d.do({ type: "write_plan" }).settle();
    expect(d.state().plan?.doc?.added.some((a) => a.id === change?.id)).toBe(false);
    const v1 = d.state().plan?.doc;
    d.do({ type: "say", text: "Show allergens on every dish" }).settle();
    const v2 = d.state().plan?.doc;
    expect(v2?.version).toBe(2);
    expect(v2?.notes).toEqual(["Show allergens on every dish"]);
    expect(v2?.hash).not.toBe(v1?.hash);
  });

  it("hears what is said while it is being written, also after a stop", () => {
    const d = new Drive(table)
      .do({ type: "choose_size", size: "small" })
      .answerAll()
      .approve("brief")
      .settle();
    d.do({ type: "write_plan" }).wait(6000).do({ type: "say", text: "Add a tip" });
    d.wait(1500).do({ type: "stop" }).do({ type: "say", text: "Big text on the bill" }).wait(9000);
    expect(d.state().plan?.doc).toBeNull();
    d.do({ type: "resume" }).settle();
    expect(d.state().plan?.doc).toMatchObject({ version: 1, notes: ["Add a tip", "Big text on the bill"] });
  });
});

describe("an idea of their own, with no agent connected", () => {
  it("is told at once which example this is", () => {
    const d = new Drive(table, { idea: "An app for my dog walkers", title: "Dog walkers", own: true });
    const [idea, notice] = d.state(T0).chat;
    expect(idea).toMatchObject({ kind: "idea", text: "An app for my dog walkers" });
    expect(notice).toMatchObject({ kind: "notice", tone: "info" });
    expect(notice?.kind === "notice" && notice.text).toContain("Garden Kitchen");
  });
});

describe("every recorded example", () => {
  const UNTIL: Until[] = ["questions", "brief", "research", "plan", "end"];
  it.each(CARDS.map((c) => c.slug))("%s plays to the end, and stops at every step", async (slug) => {
    const recording = await loadRecording(slug);
    for (const until of UNTIL) {
      const { startedAt, commands } = playTo(recording, recording, until, T0);
      const project = { idea: recording.idea, title: recording.title, startedAt };
      const log = direct({ recording, project, commands });
      expect(log.at(-1)?.at).toBeLessThanOrEqual(T0 + 1);
      const s = reduce(emptyState(), log);
      if (until === "end") expect(s.approvals.plan).toBeDefined();
      else expect(s.step).toBe(until);
      expect(s.failure).toBeNull();
      expect(s.refused).toBeNull();
    }
  });
});

describe("text in pieces", () => {
  it("puts together to the same text and never splits a line break or a pair", () => {
    const text = 'const a = "🌿 leaves";\n\n  return <View style={styles.row} />;\n';
    const parts = pieces(text);
    expect(parts.join("")).toBe(text);
    for (const p of parts) {
      expect(p.slice(0, -1)).not.toContain("\n");
      expect(p).toBe(Buffer.from(p, "utf8").toString("utf8"));
    }
  });
});
