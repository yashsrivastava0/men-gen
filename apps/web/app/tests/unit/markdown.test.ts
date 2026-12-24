import { describe, expect, it } from "vitest";
import { blocks, spans } from "~/lib/markdown";

describe("the long document", () => {
  it("is read into headings, words, lists and tables", () => {
    const read = blocks(
      "# App\n\nTwo **bold**\nlines.\n\n- one\n  - under it\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n---",
    );
    expect(read.map((b) => b.kind)).toEqual(["heading", "text", "list", "table", "rule"]);
    expect(read[2]).toMatchObject({ items: [{ depth: 0 }, { depth: 1 }] });
    expect(read[3]).toMatchObject({ head: [[{ text: "a" }], [{ text: "b" }]] });
  });

  it("keeps anything that looks like a tag or a link as plain words", () => {
    const text = '<script>alert(1)</script> [x](javascript:alert(1)) <img src=x onerror="y">';
    expect(blocks(text)).toEqual([{ kind: "text", spans: [{ text }] }]);
    expect(spans("5 * 3 * 2")).toEqual([{ text: "5 * 3 * 2" }]);
  });
});
