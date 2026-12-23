import { Text } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { guideDepth, indentOf } from "~/components/code/guides";
import { languageOf } from "~/components/code/language";

describe("the code view", () => {
  it("knows a file's language from its name", () => {
    expect(languageOf("app/(tabs)/menu.tsx")).toBe("tsx");
    expect(languageOf("server/routes/orders.ts")).toBe("ts");
    expect(languageOf("server/schema.sql")).toBe("sql");
    expect(languageOf("spec/INDEX.MD")).toBe("md");
    expect(languageOf(".github/checks.yml")).toBe("yaml");
    expect(languageOf("LICENSE")).toBe("text");
  });

  it("measures how far a line is indented", () => {
    expect(indentOf("const a = 1;")).toBe(0);
    expect(indentOf("    return a;")).toBe(4);
    expect(indentOf("\t\treturn a;")).toBe(4);
    expect(indentOf("   ")).toBe(-1);
    expect(indentOf("")).toBe(-1);
  });

  it("lets the guides run through an empty line only where the block goes on", () => {
    const doc = Text.of([
      "function a() {",
      "  one();",
      "",
      "  if (b) {",
      "    two();",
      "",
      "  }",
      "}",
      "",
      "const c = 1;",
    ]);
    expect(guideDepth(doc, 3)).toBe(2);
    expect(guideDepth(doc, 6)).toBe(2);
    expect(guideDepth(doc, 9)).toBe(0);
    expect(guideDepth(doc, 5)).toBe(4);
  });
});
