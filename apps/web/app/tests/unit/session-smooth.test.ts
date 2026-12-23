import { describe, expect, it } from "vitest";
import { smoother } from "~/session/smooth";

/** A clock of our own: a frame every 16 ms, only when asked for. */
function fakeClock() {
  let now = 0;
  let id = 0;
  let hidden = false;
  const waiting = new Map<number, () => void>();
  return {
    clock: {
      now: () => now,
      frame: (run: () => void) => {
        waiting.set(++id, run);
        return id;
      },
      cancel: (n: number) => void waiting.delete(n),
      hidden: () => hidden,
    },
    frames(count: number) {
      for (let i = 0; i < count; i++) {
        now += 16;
        const runs = [...waiting.values()];
        waiting.clear();
        for (const run of runs) run();
      }
    },
    hide: () => {
      hidden = true;
    },
    pending: () => waiting.size,
  };
}

describe("smoother", () => {
  it("writes a lump evenly and is done in about a second", () => {
    const t = fakeClock();
    const shown: string[] = [];
    const s = smoother((text) => shown.push(text), { clock: t.clock });
    const text = "const menu = useMenu();\n".repeat(20);
    s.push(text);
    t.frames(8);
    const early = shown.at(-1)?.length ?? 0;
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(text.length);
    t.frames(80);
    expect(shown.at(-1)).toBe(text);
    expect(t.pending()).toBe(0);
    // only ever grows, and never invents anything
    shown.reduce((before, after) => {
      expect(after.startsWith(before)).toBe(true);
      return after;
    }, "");
  });

  it("catches up instead of falling behind when a lot arrives", () => {
    const t = fakeClock();
    let last = "";
    const s = smoother(
      (text) => {
        last = text;
      },
      { clock: t.clock },
    );
    let text = "";
    for (let i = 0; i < 40; i++) {
      text += "x".repeat(120);
      s.push(text);
      t.frames(3);
    }
    // behind by no more than what came in during the last third of a second or so
    expect(text.length - last.length).toBeLessThan(120 * 9);
  });

  it("shows everything at once without motion, in a hidden tab, and on flush", () => {
    const t = fakeClock();
    let last = "";
    const show = (text: string) => {
      last = text;
    };
    smoother(show, { still: true, clock: t.clock }).push("all of it");
    expect(last).toBe("all of it");

    const s = smoother(show, { clock: t.clock });
    s.push("one two three");
    s.flush();
    expect(last).toBe("one two three");
    s.push("one two three four");
    t.hide();
    t.frames(1);
    expect(last).toBe("one two three four");
  });

  it("starts again for another text, and never cuts an emoji in half", () => {
    const t = fakeClock();
    const shown: string[] = [];
    const s = smoother((text) => shown.push(text), { clock: t.clock });
    s.push("first file");
    s.flush();
    s.push("🍋🍋🍋🍋🍋🍋");
    t.frames(80);
    expect(shown.at(-1)).toBe("🍋🍋🍋🍋🍋🍋");
    for (const text of shown.slice(1)) expect(text).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });
});
