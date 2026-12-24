import { describe, expect, it } from "vitest";
import { type KeyPlace, keyAction } from "~/components/questions/keys";

const place: KeyPlace = {
  typing: false,
  covered: false,
  answer: null,
  control: false,
  here: true,
  answers: 3,
  own: true,
  answered: false,
};

describe("keys while a question is open", () => {
  it("numbers pick the answer with that number, the one after them is the person's own words", () => {
    expect(keyAction({ key: "1" }, place)).toEqual({ do: "pick", index: 0 });
    expect(keyAction({ key: "3" }, place)).toEqual({ do: "pick", index: 2 });
    expect(keyAction({ key: "4" }, place)).toEqual({ do: "write" });
    expect(keyAction({ key: "4" }, { ...place, own: false })).toBeNull();
    expect(keyAction({ key: "5" }, place)).toBeNull();
    expect(keyAction({ key: "0" }, place)).toBeNull();
  });

  it("does nothing while someone types, over a dialog, or with a modifier", () => {
    for (const key of ["1", "Enter", "ArrowDown"]) {
      expect(keyAction({ key }, { ...place, typing: true, answered: true })).toBeNull();
      expect(keyAction({ key }, { ...place, covered: true, answered: true })).toBeNull();
      expect(keyAction({ key, ctrlKey: true }, { ...place, answered: true })).toBeNull();
      expect(keyAction({ key, metaKey: true }, { ...place, answered: true })).toBeNull();
      expect(keyAction({ key, altKey: true }, { ...place, answered: true })).toBeNull();
      expect(keyAction({ key, isComposing: true }, { ...place, answered: true })).toBeNull();
    }
  });

  it("Enter picks the answer it is on, and goes on from one that is picked", () => {
    expect(keyAction({ key: "Enter" }, { ...place, answer: { picked: false } })).toBeNull();
    expect(keyAction({ key: "Enter" }, { ...place, answer: { picked: true }, answered: true })).toEqual({
      do: "next",
    });
  });

  it("Enter leaves every other button alone", () => {
    expect(keyAction({ key: "Enter" }, { ...place, control: true, answered: true })).toBeNull();
  });

  it("Enter goes on with an answer, and only points at Skip without one", () => {
    expect(keyAction({ key: "Enter" }, { ...place, answered: true })).toEqual({ do: "next" });
    expect(keyAction({ key: "Enter" }, place)).toEqual({ do: "to-skip" });
  });

  it("a key that is held down answers nothing", () => {
    expect(keyAction({ key: "Enter", repeat: true }, { ...place, answered: true })).toBeNull();
    expect(keyAction({ key: "1", repeat: true }, place)).toBeNull();
    expect(keyAction({ key: "ArrowDown", repeat: true }, place)).toEqual({ do: "walk", by: 1 });
  });

  it("arrows and Enter are left alone elsewhere on the page", () => {
    const there = { ...place, here: false, answered: true };
    expect(keyAction({ key: "ArrowDown" }, there)).toBeNull();
    expect(keyAction({ key: "Enter" }, there)).toBeNull();
    expect(keyAction({ key: "2" }, there)).toEqual({ do: "pick", index: 1 });
  });
});
