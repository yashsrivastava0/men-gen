import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  answerText,
  isAnswered,
  movePick,
  ownWords,
  pickedIds,
  sameAnswer,
  togglePick,
  withOwnWords,
} from "~/session/answers";
import { hashOf, sha256, shortHash, stableStringify } from "~/session/hash";
import type { Answer, Card } from "~/session/types";
import { clock, count, lengthText, questionCount, spanText } from "~/session/wording";

const card = (type: Card["type"], patch: Partial<Card> = {}): Card => ({
  id: "c",
  type,
  question: "Which?",
  options: [
    { id: "a", label: "Alpha" },
    { id: "b", label: "Beta" },
    { id: "c", label: "Gamma" },
  ],
  allowOther: true,
  allowDecide: true,
  allowSkip: true,
  ...patch,
});

describe("fingerprints", () => {
  it("SHA-256 matches the platform's own, at every length around a block", () => {
    for (const n of [0, 1, 3, 55, 56, 57, 63, 64, 65, 119, 120, 1000]) {
      const text = "é🌿a".repeat(n).slice(0, n);
      expect(sha256(text)).toBe(createHash("sha256").update(text).digest("hex"));
    }
  });
  it("the same content gives the same hash, whatever the order of its keys", () => {
    expect(hashOf({ b: 1, a: [2, { d: 3, c: undefined }] })).toBe(hashOf({ a: [2, { d: 3 }], b: 1 }));
    expect(hashOf({ a: 1 })).not.toBe(hashOf({ a: 2 }));
    expect(stableStringify({ b: undefined, a: null })).toBe('{"a":null}');
    expect(shortHash(hashOf("x"))).toHaveLength(7);
  });
});

describe("answers", () => {
  it("one answer: a new pick replaces the old one, and picking it again takes it back", () => {
    const c = card("choose_one");
    const a = togglePick(c, undefined, "a");
    expect(togglePick(c, a, "b")).toEqual({ kind: "picks", ids: ["b"] });
    expect(isAnswered(togglePick(c, a, "a"))).toBe(false);
  });
  it("several answers: picks add up and own words stay", () => {
    const c = card("pick_many");
    let a: Answer = togglePick(c, undefined, "b");
    a = withOwnWords(c, a, "Delta");
    a = togglePick(c, a, "a");
    expect(a).toEqual({ kind: "picks", ids: ["b", "a"], text: "Delta" });
    expect(answerText(c, a)).toBe("Beta\u00a0· Alpha\u00a0· Delta");
    expect(ownWords(a)).toBe("Delta");
  });
  it("own words replace the pick where only one answer is allowed", () => {
    const c = card("choose_one");
    expect(withOwnWords(c, togglePick(c, undefined, "a"), "Neither")).toEqual({
      kind: "picks",
      ids: [],
      text: "Neither",
    });
    expect(withOwnWords(card("open", { options: [] }), undefined, "Free text")).toEqual({
      kind: "text",
      text: "Free text",
    });
  });
  it("a ranking can be moved, never past its ends", () => {
    expect(movePick(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(movePick(["a", "b", "c"], "a", 9)).toEqual(["b", "c", "a"]);
    expect(movePick(["a", "b"], "zz", 0)).toEqual(["a", "b"]);
  });
  it("blank is a skip, and options that are gone are ignored", () => {
    expect(isAnswered({ kind: "text", text: "  " })).toBe(false);
    expect(isAnswered({ kind: "skip" })).toBe(false);
    expect(isAnswered({ kind: "decide" })).toBe(true);
    expect(pickedIds(card("pick_many"), { kind: "picks", ids: ["a", "old"] })).toEqual(["a"]);
    expect(answerText(card("open", { options: [] }), { kind: "skip" })).toBe("Skipped");
    expect(answerText(card("choose_one", { decideAs: "Alpha" }), { kind: "decide" })).toBe("Alpha");
  });
  it("knows when two answers say the same", () => {
    expect(sameAnswer({ kind: "picks", ids: ["a"] }, { kind: "picks", ids: ["a"], text: " " })).toBe(true);
    expect(sameAnswer({ kind: "picks", ids: ["a", "b"] }, { kind: "picks", ids: ["b", "a"] })).toBe(false);
    expect(sameAnswer({ kind: "text", text: "a" }, { kind: "decide" })).toBe(false);
  });
});

describe("words about time and numbers", () => {
  it("says how long things take the way a person would", () => {
    expect(spanText([24, 64])).toBe("25 to 65 seconds");
    expect(spanText([3, 5])).toBe("about 5 seconds");
    expect(spanText([120, 200])).toBe("2 to 3 minutes");
    expect(spanText([420, 2520])).toBe("7 to 42 minutes");
    expect(clock(74)).toBe("1:14");
    expect(lengthText(334)).toBe("5 min 34 s");
    expect(lengthText(41)).toBe("41 s");
  });
  it("drops the total once it is passed", () => {
    expect(questionCount(3, 7)).toBe("Question 3 of about 7");
    // no line ever promises more than the most we ask
    expect(questionCount(3, 12)).toBe("Question 3");
    expect(questionCount(13, 12)).toBe("Question 13");
    expect(questionCount(2, null)).toBe("Question 2");
    expect(count(1, "topic")).toBe("1 topic");
    expect(count(1200, "page")).toBe("1,200 pages");
  });
});
