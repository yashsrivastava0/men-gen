import { describe, expect, it } from "vitest";
import {
  type Beats,
  beatsAt,
  clearAt,
  DIVE,
  DONE,
  type Key,
  partOf,
  placeAt,
  type Spans,
} from "~/components/home/journey/path";

const spans: Spans = {
  ask: { from: 1000, to: 1500 },
  brief: { from: 2500, to: 3000 },
  map: { from: 4000, to: 4800 },
  code: { from: 5800, to: 6600 },
};
const everywhere = Array.from({ length: 700 }, (_, i) => i * 10);

describe("the journey on the homepage", () => {
  it("begins with nothing done and ends with everything done", () => {
    expect(beatsAt(0, spans)).toEqual({
      picked: 0,
      corrected: false,
      drawn: 0,
      landed: false,
      complete: false,
      approved: false,
      left: false,
      written: 0,
      real: false,
    } satisfies Beats);
    expect(beatsAt(spans.code.to, spans)).toEqual(DONE);
  });

  it("never takes anything back while scrolling down", () => {
    const all = everywhere.map((y) => beatsAt(y, spans));
    for (const key of Object.keys(DONE) as (keyof Beats)[])
      all.reduce((before, now) => {
        expect(Number(now[key])).toBeGreaterThanOrEqual(Number(before[key]));
        return now;
      });
  });

  it("writes no code before the plan is approved", () => {
    for (const y of everywhere) {
      const beats = beatsAt(y, spans);
      if (beats.written > 0) expect(beats.approved).toBe(true);
      if (beats.real) expect(beats.written).toBe(1);
    }
  });

  it("holds the phone still while a scene stays, and moves it without a jump in between", () => {
    const keys: Key[] = [
      { at: 0, x: 600, y: 160, s: 0.8 },
      { at: 1000, x: 900, y: 90, s: 0.9 },
      { at: 1500, x: 900, y: 90, s: 0.9 },
      { at: 2500, x: 980, y: 140, s: 0.7 },
    ];
    expect(placeAt(0, keys)).toEqual({ x: 600, y: 160, s: 0.8 });
    expect(placeAt(1250, keys)).toEqual({ x: 900, y: 90, s: 0.9 });
    expect(placeAt(9999, keys)).toEqual({ x: 980, y: 140, s: 0.7 });
    let before = placeAt(0, keys);
    for (let y = 10; y <= 2500; y += 10) {
      const now = placeAt(y, keys);
      expect(Math.abs(now.x - before.x)).toBeLessThan(6);
      before = now;
    }
  });

  it("hides the phone only while it is a screen on the map", () => {
    expect(clearAt(0, spans.map)).toBe(1);
    expect(clearAt(partOf(spans.map, DIVE).from, spans.map)).toBe(1);
    expect(clearAt(partOf(spans.map, DIVE).to, spans.map)).toBe(0);
    expect(clearAt(spans.map.to, spans.map)).toBe(0);
    expect(clearAt(spans.code.from, spans.map)).toBe(1);
  });
});
