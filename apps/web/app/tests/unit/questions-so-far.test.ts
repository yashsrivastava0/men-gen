import { describe, expect, it } from "vitest";
import { type Asked, draftSketch, namesOf, soFarLines } from "~/components/questions/so-far";
import { loadRecording } from "~/demo/recordings";
import type { Answer, AnswerRecord, Batch, SoFarRow } from "~/session/types";

const yoga = await loadRecording("yoga-studio");
const [first] = yoga.interview.batches as [Batch, ...Batch[]];
const fromIdea: SoFarRow[] = yoga.interview.soFar
  .filter((r) => r.after === "idea")
  .map(({ after: _, ...row }) => row);
const start: Asked = { soFar: fromIdea, stillOpen: [], answers: {}, batch: first };
const line = (lines: ReturnType<typeof soFarLines>, cardId: string) => lines.find((l) => l.cardId === cardId);
const answer = (id: string) => yoga.interview.answers[id] as Answer;

describe("your app so far, for a recorded example", () => {
  it("has every line from the start, and each keeps its place", () => {
    const before = soFarLines(start, yoga, {});
    expect(before.map((l) => l.id)).toEqual(yoga.interview.soFar.map((r) => r.id));
    expect(before.filter((l) => l.state === "sent")).toHaveLength(fromIdea.length);
    const after = soFarLines(start, yoga, { pay: answer("pay") });
    expect(after.map((l) => l.id)).toEqual(before.map((l) => l.id));
  });

  it("fills a line the moment an answer is picked, and says it is not sent", () => {
    const row = yoga.interview.soFar.find((r) => r.after === "pay");
    expect(line(soFarLines(start, yoga, {}), "pay")).toMatchObject({ state: "open", value: null });
    expect(line(soFarLines(start, yoga, { pay: answer("pay") }), "pay")).toMatchObject({
      state: "picked",
      value: row?.value,
    });
  });

  it("uses the person's own answer when it is another one", () => {
    const lines = soFarLines(start, yoga, { pay: { kind: "picks", ids: [], text: "They pay in cash" } });
    expect(line(lines, "pay")).toMatchObject({ state: "picked", value: "They pay in cash" });
  });

  it("'You decide' shows what we would take", () => {
    const row = yoga.interview.soFar.find((r) => r.after === "pay");
    expect(line(soFarLines(start, yoga, { pay: { kind: "decide" } }), "pay")?.value).toEqual(row?.value);
  });

  it("a blank or taken back answer leaves the line open", () => {
    expect(line(soFarLines(start, yoga, { pay: { kind: "picks", ids: [] } }), "pay")?.state).toBe("open");
  });

  it("a skipped question is ours, not still open", () => {
    const skipped: AnswerRecord = {
      cardId: "pay",
      answer: { kind: "skip" },
      text: "Skipped",
      assumed: false,
    };
    const lines = soFarLines({ ...start, answers: { pay: skipped }, batch: null }, yoga, {});
    expect(line(lines, "pay")).toMatchObject({ state: "left", value: null });
  });

  it("only offers to open questions that are really there", () => {
    const lines = soFarLines(start, yoga, {});
    const asked = new Set(first.groups.flatMap((g) => g.cards).map((c) => c.id));
    for (const l of lines) if (l.state === "open" && l.cardId) expect(asked).toContain(l.cardId);
    expect(lines.some((l) => l.state === "open" && !l.cardId)).toBe(true);
  });
});

describe("your app so far, for a live project", () => {
  const asked: Asked = {
    soFar: [{ id: "name", label: "Name", value: "TruckSetu", source: "you" }],
    stillOpen: ["Who approves a booking", "Paying for yoga classes"],
    answers: {},
    batch: first,
  };
  // changed by design: one line for each question (under its short name), not one for each group
  it("gives each question's answer a line of its own", () => {
    const lines = soFarLines(asked, null, { pay: { kind: "picks", ids: [], text: "By card" } });
    expect(lines.find((l) => l.cardId === "pay")).toMatchObject({
      value: "By card",
      state: "picked",
    });
  });
  it("names each open topic once", () => {
    const labels = soFarLines(asked, null, {}).map((l) => l.label.toLowerCase());
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toContain("who approves a booking");
  });
});

describe("the phone while answers are picked", () => {
  it("shows the app after the newest answer", () => {
    expect(draftSketch(first, yoga, {}, "pay")).toBeNull();
    expect(draftSketch(first, yoga, { pay: answer("pay") }, "pay")).toMatchObject(
      yoga.interview.sketches.pay ?? {},
    );
    const both = { pay: answer("pay"), place: answer("place") };
    expect(draftSketch(first, yoga, both, "place")).toMatchObject(yoga.interview.sketches.place ?? {});
    expect(draftSketch(first, yoga, both, "pay")).toMatchObject(yoga.interview.sketches.pay ?? {});
    // nothing picked on this question yet: the phone keeps what the last answer did
    expect(draftSketch(first, yoga, { pay: answer("pay") }, "place")).toMatchObject(
      yoga.interview.sketches.pay ?? {},
    );
  });

  it("lights the part up again for another pick, not for another letter", () => {
    const key = (a: Answer, id: string) => draftSketch(first, yoga, { [id]: a }, id)?.touchKey;
    const [one, two] = first.groups[0]?.cards[0]?.options ?? [];
    expect(key({ kind: "picks", ids: [one?.id ?? ""] }, "pay")).not.toBe(
      key({ kind: "picks", ids: [two?.id ?? ""] }, "pay"),
    );
    const ids = [one?.id ?? ""];
    expect(key({ kind: "picks", ids, text: "Al" }, "pay")).toBe(
      key({ kind: "picks", ids, text: "Also" }, "pay"),
    );
  });

  it("claims nothing the recording does not know", () => {
    const known = yoga.interview.sketches.pay;
    const [, two] = first.groups[0]?.cards[0]?.options ?? [];
    // another pick: the screen it is about, with nothing on it lit up
    const other = draftSketch(first, yoga, { pay: { kind: "picks", ids: [two?.id ?? ""] } }, "pay");
    expect(other).toMatchObject({ screenId: known?.screenId, reveal: known?.reveal });
    expect(other?.touched).toBeUndefined();
    // their own words: the phone stays as it is
    const words: Answer = { kind: "text", text: "One studio, and English is enough" };
    expect(draftSketch(first, yoga, { place: words }, "place")).toBeNull();
    expect(draftSketch(first, yoga, { pay: answer("pay"), place: words }, "place")).toMatchObject(
      known ?? {},
    );
    // left to us, it is the answer the recording has
    expect(draftSketch(first, yoga, { place: { kind: "decide" } }, "place")).toMatchObject(
      yoga.interview.sketches.place ?? {},
    );
  });

  it("knows nothing about a live project", () => {
    expect(draftSketch(first, null, { pay: answer("pay") }, "pay")).toBeNull();
  });
});

describe("the short names of questions", () => {
  it("come from the one line a question fills in; of two lines neither says it all", () => {
    expect(
      namesOf([
        { label: "Working name" },
        { question: "pay", label: "They pay by" },
        { question: "place", label: "Where it starts" },
        { question: "place", label: "Languages" },
      ]),
    ).toEqual({ pay: "They pay by" });
  });
});
