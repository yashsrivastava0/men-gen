import { beforeAll, describe, expect, it } from "vitest";
import {
  areaName,
  briefHistory,
  briefNumbers,
  canUndo,
  changedLines,
  checksOf,
  countSources,
  draftLines,
  lineKey,
  linesOf,
  onlyFrom,
  saysOneLine,
  screensByArea,
  sharedTag,
  shownBrief,
  wasUndone,
} from "~/components/brief/brief";
import { originsOf } from "~/components/brief/origins";
import { loadRecording } from "~/demo/recordings";
import type { Recording } from "~/demo/recordings/types";
import { direct, playTo } from "~/session/director";
import { emptyState, openBatch, reduce } from "~/session/reducer";
import type { BriefDoc, DocVersion, ProjectState, StudioCommand, TimedCommand } from "~/session/types";

const T0 = Date.UTC(2026, 11, 23, 9, 0, 0);
let yoga: Recording;

beforeAll(async () => {
  yoga = await loadRecording("yoga-studio");
});

/** The project after these commands, with everything they set off finished (or `ms` after the last). */
function after(commands: readonly TimedCommand[], startedAt: number, ms = Number.POSITIVE_INFINITY) {
  const last = commands.at(-1)?.at ?? startedAt;
  const project = { idea: yoga.idea, title: yoga.title, startedAt };
  const log = direct({ recording: yoga, project, commands: [...commands] });
  return reduce(
    emptyState(),
    log.filter((e) => e.at <= last + ms),
  );
}

function atBrief(more: StudioCommand[] = []): ProjectState {
  const { startedAt, commands } = playTo(yoga, { idea: yoga.idea, title: yoga.title }, "brief", T0);
  return after([...commands, ...more.map((command, i) => ({ at: T0 + 5000 * (i + 1), command }))], startedAt);
}

const briefOf = (s: ProjectState): BriefDoc => {
  if (!s.brief) throw new Error("no Brief");
  return s.brief;
};

/** Every question of the first batch left to us, and all the others with it. */
function decidedForThem(ms?: number): ProjectState {
  const { startedAt, commands } = playTo(yoga, { idea: yoga.idea, title: yoga.title }, "questions", T0);
  const batch = openBatch(after(commands, startedAt));
  if (!batch) throw new Error("no questions");
  const command = { type: "send_answers", batchId: batch.id, answers: {}, decideRest: true } as const;
  return after([...commands, { at: T0 + 1000, command }], startedAt, ms);
}

describe("the document", () => {
  it("counts every line once, by where it came from", () => {
    const brief = briefOf(atBrief());
    const shown = shownBrief(brief);
    const rows = brief.sections.flatMap((s) => s.rows).length;
    const total = countSources(shown).reduce((n, c) => n + c.lines, 0);
    expect(total).toBe(rows + brief.assumptions.length);
    expect(countSources(shown).at(0)?.source).toBe("you");
    expect(countSources(shown).at(-1)).toEqual({ source: "assumed", lines: brief.assumptions.length });
  });

  it("shows only the lines from one source, and leaves out empty sections", () => {
    const shown = shownBrief(briefOf(atBrief()));
    const typical = onlyFrom(shown, "typical");
    expect(typical.sections.flatMap((s) => s.rows).every((r) => r.source === "typical")).toBe(true);
    expect(typical.sections.every((s) => s.rows.length > 0)).toBe(true);
    expect(typical.assumed).toEqual([]);
    expect(onlyFrom(shown, "assumed").sections).toEqual([]);
    expect(onlyFrom(shown, null)).toBe(shown);
  });

  it("says a question left to us once, on its line, and follows the person there", () => {
    const brief = briefOf(decidedForThem());
    const left = brief.assumptions.filter((a) => a.id.startsWith("answer-"));
    expect(left.length).toBeGreaterThan(0);
    const onRows = new Set(brief.sections.flatMap((s) => s.rows.map((r) => `answer-${r.cardId}`)));
    const shown = shownBrief(brief);
    expect(shown.assumed.some((a) => onRows.has(a.id))).toBe(false);

    const one = left.find((a) => onRows.has(a.id));
    const changed: BriefDoc = {
      ...brief,
      assumptions: brief.assumptions.map((a) =>
        a.id === one?.id ? { ...a, decision: "change", value: "My own words" } : a,
      ),
    };
    const row = shownBrief(changed)
      .sections.flatMap((s) => s.rows)
      .find((r) => `answer-${r.cardId}` === one?.id);
    expect(row).toMatchObject({ value: "My own words", source: "you" });
  });

  it("keeps a list a list after it was edited as text", () => {
    expect(linesOf("One\n two \n\n")).toEqual(["One", "two"]);
    expect(linesOf(["One", "two"])).toEqual(["One", "two"]);
    expect(linesOf("One line")).toEqual(["One line"]);
  });

  it("counts a line that waits for its words under no source, and finds an assumption by its name", () => {
    const brief = briefOf(atBrief());
    const [assumption] = brief.assumptions;
    if (!assumption) throw new Error("nothing assumed");
    const waiting = {
      id: "geo",
      label: "Where",
      value: "",
      source: "assumed",
      editable: true,
      missing: true,
    };
    const same = { id: "x", label: "X", value: "x", source: "assumed", editable: true } as const;
    const more: BriefDoc = {
      ...brief,
      sections: [
        ...brief.sections,
        {
          id: "more",
          title: "More",
          rows: [
            { ...waiting, source: "assumed" },
            { ...same, assumptionId: assumption.id },
          ],
        },
      ],
    };
    const lines = (b: BriefDoc) => countSources(shownBrief(b)).reduce((n, c) => n + c.lines, 0);
    // one line more, one assumption less, and the waiting line not at all
    expect(lines(more)).toBe(lines(brief));
    const assumed = onlyFrom(shownBrief(more), "assumed").sections.flatMap((s) => s.rows.map((r) => r.id));
    expect(assumed).toContain("x");
    expect(assumed).not.toContain("geo");
    const say = originsOf({ batches: [], answers: {}, idea: "" });
    expect(say({ ...waiting, source: "assumed" }).text).toContain("not said this yet");
  });

  it("knows when a line repeats the sentence about the app", () => {
    const row = (value: string | string[]): BriefDoc => ({
      ...briefOf(atBrief()),
      oneLine: "Members book classes.",
      sections: [
        {
          id: "idea",
          title: "The idea",
          rows: [{ id: "1", label: "What", value, source: "you", editable: true }],
        },
      ],
    });
    expect(saysOneLine(row("members book classes"))).toBe(true);
    expect(saysOneLine(row("Members book classes and pay"))).toBe(false);
    expect(saysOneLine(row(["Members", "book"]))).toBe(false);
  });

  it("says who, in the person's own words", () => {
    const s = atBrief();
    const originOf = originsOf(s);
    const rows = briefOf(s).sections.flatMap((x) => x.rows);
    const quoted = rows.find((r) => r.quote);
    if (!quoted) throw new Error("no quote");
    expect(originOf(quoted).words).toBe(quoted.quote);
    const typical = rows.find((r) => r.source === "typical");
    if (!typical) throw new Error("no usual choice");
    expect(originOf(typical).words).toBeUndefined();
    const first = { id: "x", label: "X", value: "x", source: "you", understoodId: "what", editable: true };
    expect(originOf({ ...first, source: "you" })).toEqual({ text: "Your first message", words: s.idea });
  });
});

describe("please check", () => {
  it("asks for the important ones first and counts what is left", () => {
    const [first, second] = briefOf(atBrief()).assumptions.filter((a) => a.important);
    if (!first || !second) throw new Error("not enough to check");
    const before = checksOf(briefOf(atBrief()));
    const after = checksOf(
      briefOf(
        atBrief([
          { type: "decide_assumption", id: first.id, decision: "keep" },
          { type: "decide_assumption", id: second.id, decision: "change", value: "Something else" },
        ]),
      ),
    );
    expect(before.done).toBe(0);
    expect(before.important.every((a) => a.important)).toBe(true);
    expect(before.left).toBe(before.important.length + before.small.length);
    expect(after.done).toBe(2);
    expect(after.left).toBe(before.left - 2);
  });
});

describe("while the Brief is written", () => {
  it("shows what they told us, and most of it finds its line in the document", () => {
    const writing = { ...atBrief(), brief: null };
    const lines = draftLines(writing);
    expect(lines.length).toBeGreaterThan(5);
    // it begins with their idea, as we understood it
    expect(lines.map((l) => l.key).indexOf("idea:what")).toBe(0);
    // and says nothing twice: the answer about the place replaces the place of the idea
    expect(lines.filter((l) => l.label === "Where")).toHaveLength(1);
    expect(new Set(lines.map((l) => l.key)).size).toBe(lines.length);
    expect(lines.every((l) => l.lines.length > 0 && l.label !== "")).toBe(true);
    const keys = new Set(briefOf(atBrief()).sections.flatMap((s) => s.rows.map(lineKey)));
    expect(lines.filter((l) => keys.has(l.key)).length).toBeGreaterThan(lines.length / 2);
  });

  it("marks what we decided for them, and has it before the Brief is there", () => {
    const writing = decidedForThem(2000);
    expect(writing.brief).toBeNull();
    expect(writing.work?.kind).toBe("writing_brief");
    expect(draftLines(writing).some((l) => l.source === "assumed")).toBe(true);
  });
});

describe("versions", () => {
  const v = (version: number, summary: string): DocVersion => ({
    doc: "brief",
    version,
    hash: `h${version}`,
    at: version,
    summary,
  });

  it("offers an undo for every change, and none for the first version", () => {
    expect(canUndo([v(1, "First version")])).toBe(false);
    expect(canUndo([v(1, "First version"), v(2, "")])).toBe(true);
    expect(canUndo([v(1, "First version"), v(2, ""), v(3, "Undone.")])).toBe(false);
    expect(canUndo([v(1, "First version"), v(2, ""), v(3, "x"), v(4, "Undone.")])).toBe(true);
    expect(wasUndone([v(1, "First version"), v(2, ""), v(3, "Undone.")])).toBe(true);
    expect(wasUndone([v(1, "First version"), v(2, "")])).toBe(false);
  });

  it("agrees with what the project really does", () => {
    const row = briefOf(atBrief()).sections[0]?.rows[0];
    if (!row) throw new Error("no line");
    const edit: StudioCommand = { type: "edit_row", rowId: row.id, value: "New words" };
    expect(canUndo(atBrief([edit]).versions)).toBe(true);
    const undone = atBrief([edit, { type: "undo" }]);
    expect(canUndo(undone.versions)).toBe(false);
    expect(briefOf(undone).sections[0]?.rows[0]?.value).toEqual(row.value);
  });

  it("names what changed, and what it said before", () => {
    const before = briefOf(atBrief());
    const row = before.sections[0]?.rows[0];
    const a = before.assumptions[0];
    if (!row || !a) throw new Error("nothing to change");
    const edited = briefOf(atBrief([{ type: "edit_row", rowId: row.id, value: "New words" }]));
    expect(changedLines(edited, before)).toEqual([
      { id: row.id, text: row.label, was: linesOf(row.value).join(", ") },
    ]);
    const decided = briefOf(
      atBrief([{ type: "decide_assumption", id: a.id, decision: "change", value: "Other words" }]),
    );
    expect(changedLines(decided, before)).toEqual([{ id: a.id, text: "Other words", was: a.text }]);
    expect(changedLines(before, before)).toEqual([]);
  });

  it("knows every version from the project's events, not from what this page has seen", () => {
    const { rows } = briefOf(atBrief()).sections[0] ?? { rows: [] };
    const [one, two] = rows;
    if (!one || !two) throw new Error("no lines");
    const project = atBrief([
      { type: "edit_row", rowId: one.id, value: "New words" },
      { type: "edit_row", rowId: two.id, value: "A new name" },
      { type: "undo" },
    ]);
    const history = briefHistory(project.versions);
    expect(history.map((v) => v.version)).toEqual([1, 2, 3, 4]);
    expect(history.map((v) => v.lines.map((l) => l.id))).toEqual([[], [one.id], [two.id], [two.id]]);
    expect(history.at(-1)?.lines[0]?.was).toBe("A new name");
  });

  it("passes over a version nobody told us the words of", () => {
    const first = briefOf(atBrief());
    const row = first.sections[0]?.rows[0];
    if (!row) throw new Error("no line");
    const third = briefOf(atBrief([{ type: "edit_row", rowId: row.id, value: "New words" }]));
    const heard = { ...v(2, "Noted."), brief: undefined };
    const history = briefHistory([{ ...v(1, ""), brief: first }, heard, { ...v(3, ""), brief: third }]);
    expect(history.map((x) => x.lines.length)).toEqual([0, 0, 1]);
  });
});

describe("what is said once", () => {
  const row = (id: string, tag?: string) => ({
    id,
    label: id,
    value: id,
    source: "you" as const,
    editable: true,
    ...(tag ? { tag } : {}),
  });
  const FIRST = "First version";

  it("a mark that nearly every line has is said above them", () => {
    const list = [row("a"), row("b", FIRST), row("c", FIRST), row("d", FIRST), row("e", "Later")];
    expect(sharedTag(list)).toBe(FIRST);
    // two lines without a mark: it would say something about them that nobody said
    expect(sharedTag([...list, row("f")])).toBeNull();
    expect(sharedTag([row("a", "Later"), row("b"), row("c")])).toBeNull();
    expect(sharedTag([])).toBeNull();
  });

  it("leaves out what nobody has counted yet", () => {
    const brief = briefOf(atBrief());
    expect(briefNumbers(brief)).toHaveLength(4);
    expect(briefNumbers({ ...brief, counts: { screens: 0, areas: 0, roles: 1, journeys: 0 } })).toEqual([
      "1 kind of user",
    ]);
  });
});

describe("the screens", () => {
  it("come in their areas, in the order of the Brief", () => {
    const { screens } = briefOf(atBrief());
    const areas = screensByArea(screens);
    expect(areas.flatMap((a) => a.screens)).toHaveLength(screens.length);
    expect(new Set(areas.map((a) => a.id)).size).toBe(areas.length);
    const first = areas[0];
    expect(
      screensByArea(screens, [
        { id: first?.id ?? "", name: "Real name", purpose: "", appId: "app", roleIds: [] },
      ])[0]?.name,
    ).toBe("Real name");
  });

  it("have an area name only when it is a word", () => {
    expect(areaName("class-packs")).toBe("Class packs");
    expect(areaName("area-orders")).toBe("Orders");
    expect(areaName("area-07")).toBeNull();
    expect(areaName("a1")).toBeNull();
  });
});
