import { describe, expect, it } from "vitest";
import { afterDrawn } from "~/lib/typed";

describe("what is typed while the page still draws an older text", () => {
  it("stays: an older text is only an echo of the typing", () => {
    expect(afterDrawn(["S", "Sp", "Spl"], "S")).toEqual(["Sp", "Spl"]);
    expect(afterDrawn(["S", "Sp", "Spl"], "Spl")).toEqual([]);
  });

  it("gives way to a text that was not typed here", () => {
    expect(afterDrawn(["S", "Sp"], "")).toBeNull();
    expect(afterDrawn([], "Two studios in Bengaluru")).toBeNull();
  });
});
