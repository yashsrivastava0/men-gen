import { describe, expect, it } from "vitest";
import { sortByUpdated, timeAgo } from "~/components/projects/format";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const ago = (seconds: number) => NOW - seconds * 1000;

describe("timeAgo", () => {
  it("says it in plain words", () => {
    expect(timeAgo(ago(5), NOW)).toBe("just now");
    expect(timeAgo(ago(60), NOW)).toBe("1 minute ago");
    expect(timeAgo(ago(120), NOW)).toBe("2 minutes ago");
    expect(timeAgo(ago(59 * 60), NOW)).toBe("59 minutes ago");
    expect(timeAgo(ago(3600), NOW)).toBe("1 hour ago");
    expect(timeAgo(ago(5 * 3600), NOW)).toBe("5 hours ago");
    expect(timeAgo(ago(30 * 3600), NOW)).toBe("yesterday");
    expect(timeAgo(ago(3 * 86400), NOW)).toBe("3 days ago");
    expect(timeAgo(ago(15 * 86400), NOW)).toBe("2 weeks ago");
    expect(timeAgo(ago(60 * 86400), NOW)).toBe("24 Oct 2026");
  });

  it("treats a time in the future as now", () => {
    expect(timeAgo(ago(-300), NOW)).toBe("just now");
  });
});

describe("sortByUpdated", () => {
  it("puts the newest first and leaves the list alone", () => {
    const list = [
      { id: "a", updatedAt: ago(300) },
      { id: "b", updatedAt: ago(10) },
      { id: "c", updatedAt: ago(86400) },
    ];
    expect(sortByUpdated(list).map((p) => p.id)).toEqual(["b", "a", "c"]);
    expect(list.map((p) => p.id)).toEqual(["a", "b", "c"]);
  });
});
