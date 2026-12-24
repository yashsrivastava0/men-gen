import { describe, expect, it } from "vitest";
import { DEFAULT_NEXT, isEmail, nameFromEmail, safeNext } from "~/components/auth/signin";

describe("safeNext keeps the destination inside the site", () => {
  it("keeps in-app paths, with their query and hash", () => {
    expect(safeNext("/app")).toBe("/app");
    expect(safeNext("/app/p/new")).toBe("/app/p/new");
    expect(safeNext("/app/p/abc?stage=brief#top")).toBe("/app/p/abc?stage=brief#top");
    expect(safeNext("  /app  ")).toBe("/app");
  });

  it("falls back for missing, foreign or tricky values", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "app",
      "https://example.com",
      "//example.com",
      "/\\example.com",
      "/app\\..\\x",
      "javascript:alert(1)",
      "/app\n/x",
      "/sign-in?next=/app",
    ]) {
      expect(safeNext(bad)).toBe(DEFAULT_NEXT);
    }
  });

  it("uses the fallback it is given", () => {
    expect(safeNext("https://example.com", "/")).toBe("/");
  });
});

describe("nameFromEmail", () => {
  it("turns the local part into a name", () => {
    expect(nameFromEmail("asha.rao@example.com")).toBe("Asha Rao");
    expect(nameFromEmail("JOHN_SMITH@x.org")).toBe("John Smith");
    expect(nameFromEmail("maria-luisa+work@x.org")).toBe("Maria Luisa");
    expect(nameFromEmail("lena2024@x.de")).toBe("Lena");
    expect(nameFromEmail("zoë@x.fr")).toBe("Zoë");
  });

  it("says You when nothing usable is left", () => {
    expect(nameFromEmail("")).toBe("You");
    expect(nameFromEmail("1234@x.com")).toBe("You");
    expect(nameFromEmail("@x.com")).toBe("You");
  });

  it("keeps names short", () => {
    expect(nameFromEmail(`${"a".repeat(80)}@x.com`).length).toBeLessThanOrEqual(40);
    expect(nameFromEmail("a.b.c.d.e@x.com")).toBe("A B C");
  });
});

describe("isEmail", () => {
  it("accepts ordinary addresses and rejects the rest", () => {
    expect(isEmail("asha@company.com")).toBe(true);
    expect(isEmail(" asha@company.co.uk ")).toBe(true);
    expect(isEmail("asha")).toBe(false);
    expect(isEmail("asha@company")).toBe(false);
    expect(isEmail("a sha@company.com")).toBe(false);
  });
});
