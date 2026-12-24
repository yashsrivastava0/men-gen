import { describe, expect, it } from "vitest";
import { coast } from "~/components/plan/map/coast";
import {
  arrange,
  type Box,
  layoutMap,
  type MapApp,
  type MapLayout,
  place,
} from "~/components/plan/map/layout";
import { hops } from "~/components/plan/map/trailPath";
import {
  around,
  between,
  fitView,
  keepIn,
  nextTo,
  reveal,
  seen,
  viewOnto,
  zoomAt,
  zoomOnto,
} from "~/components/plan/map/view";
import { laterField, mapApps, readPlan } from "~/components/plan/planIndex";
import { freightOutline } from "~/routes/dev/freightPlan";

/** The room for the map in the owner's window, on a tablet held upright, and on a large screen. */
const WINDOWS = [
  { w: 1000, h: 500 },
  { w: 410, h: 900 },
  { w: 1400, h: 860 },
];

const area = (id: string, screens: number, name = `Area ${id}`) => ({
  id,
  name,
  screens: Array.from({ length: screens }, (_, i) => `${id}-${i + 1}`),
});
const app = (id: string, kind: MapApp["kind"], ...sizes: number[]): MapApp => ({
  id,
  name: `The ${id} app`,
  kind,
  areas: sizes.map((n, i) => area(`${id}${i + 1}`, n)),
});

const PLANS: Record<string, MapApp[]> = {
  "one area with one screen": [app("a", "phone", 1)],
  "a yoga studio": [app("a", "phone", 3, 3, 4, 6, 2)],
  "four phone apps": [
    app("a", "phone", 6, 5, 3),
    app("b", "phone", 4, 4),
    app("c", "phone", 5, 3),
    app("d", "phone", 7),
  ],
  "phones and portals": [app("a", "phone", 6, 4), app("b", "web", 5, 3), app("c", "web", 9)],
  "a freight company with 120 screens": mapApps(readPlan(freightOutline())),
};

const overlap = (a: Box, b: Box) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.01 &&
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.01;
const inside = (a: Box, b: Box) =>
  a.x >= b.x - 0.01 && a.y >= b.y - 0.01 && a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01;
const pairs = <T>(all: readonly T[]) => all.flatMap((a, i) => all.slice(i + 1).map((b) => [a, b] as const));

function expectSound(map: MapLayout, apps: readonly MapApp[]) {
  const ids = apps.flatMap((a) => a.areas.flatMap((x) => x.screens));
  expect(map.screens.map((s) => s.id).sort()).toEqual([...ids].sort());
  expect(pairs(map.screens).filter(([a, b]) => overlap(a, b))).toEqual([]);
  expect(pairs(map.areas).filter(([a, b]) => overlap(a, b))).toEqual([]);
  expect(pairs(map.apps).filter(([a, b]) => overlap(a, b))).toEqual([]);
  for (const screen of map.screens) {
    const field = map.areas.find((a) => a.id === screen.areaId) as Box;
    expect(inside(screen, field), `${screen.id} in its area`).toBe(true);
  }
  for (const field of map.areas) {
    const land = map.apps.find((a) => a.id === field.appId) as Box;
    expect(inside(field, land), `${field.id} on its land`).toBe(true);
  }
}

describe("where the screens lie", () => {
  for (const [name, apps] of Object.entries(PLANS))
    for (const window of WINDOWS)
      it(`${name}, ${window.w} by ${window.h}: every screen once, nothing on top of anything`, () => {
        const map = layoutMap(apps, window);
        expectSound(map, apps);
        expect(map.w).toBeLessThanOrEqual(window.w + 1);
        expect(map.h).toBeLessThanOrEqual(window.h + 1);
      });

  it("is the same map every time", () => {
    const apps = PLANS["a freight company with 120 screens"] as MapApp[];
    expect(layoutMap(apps, { w: 1000, h: 500 })).toEqual(layoutMap(apps, { w: 1000, h: 500 }));
  });

  it("uses the shape of the window: wide in a wide one, high in a high one", () => {
    const apps = PLANS["four phone apps"] as MapApp[];
    const wide = layoutMap(apps, { w: 1200, h: 500 });
    const high = layoutMap(apps, { w: 500, h: 1200 });
    expect(wide.w / wide.h).toBeGreaterThan(1.4);
    expect(high.w / high.h).toBeLessThan(0.8);
  });

  it("a few screens do not become a wall of phones", () => {
    expect(layoutMap([app("a", "phone", 2)], { w: 1400, h: 860 }).screen).toBe(118);
  });

  it("more than fits at any size is still a whole map", () => {
    const apps = [app("a", "phone", ...Array.from({ length: 30 }, () => 40))];
    expectSound(layoutMap(apps, { w: 300, h: 200 }), apps);
  });

  it("nothing to show is an empty map", () => {
    expect(layoutMap([], { w: 1000, h: 500 })).toMatchObject({ w: 0, h: 0, screens: [] });
    expect(layoutMap([app("a", "phone", 0)], { w: 1000, h: 500 }).screens).toEqual([]);
  });
});

describe("a plan that grows stays the same map", () => {
  const before = [app("a", "phone", 5, 3), app("b", "web", 4)];
  const arranged = arrange(before, { w: 1000, h: 500 });
  const first = place(before, arranged);
  const at = (map: MapLayout, id: string) => {
    const s = map.screens.find((x) => x.id === id) as Box;
    return [s.x, s.y].map(Math.round);
  };

  it("one more screen in an area with room for it moves nothing", () => {
    const after = place([app("a", "phone", 6, 3), app("b", "web", 4)], arranged);
    for (const { id } of first.screens) expect(at(after, id), id).toEqual(at(first, id));
    expect(after.screens).toHaveLength(first.screens.length + 1);
  });

  it("a new area and a new app come after the others, which stay where they are", () => {
    const apps = [app("a", "phone", 5, 3, 2), app("b", "web", 4), app("c", "phone", 3)];
    const after = place(apps, arranged);
    expectSound(after, apps);
    for (const id of ["a1-1", "a1-5", "a2-3"]) expect(at(after, id), id).toEqual(at(first, id));
    const old = around(after.apps.filter((a) => a.id !== "c")) as Box;
    expect(after.apps.find((a) => a.id === "c")?.y).toBeGreaterThanOrEqual(old.y + old.h);
  });

  it("an area that is gone leaves no hole behind", () => {
    const apps = [app("a", "phone", 0, 3), app("b", "web", 4)];
    const after = place(apps, arranged);
    expectSound(after, apps);
    expect(after.areas.map((a) => a.id)).not.toContain("a1");
  });
});

describe("the view", () => {
  const room = { x: 20, y: 80, w: 960, h: 500 };
  const map = { w: 1200, h: 700 };

  it("fits all of it into the middle", () => {
    const box = seen(fitView({ x: 0, y: 0, ...map }, room), { x: 0, y: 0, ...map });
    expect(inside(box, room)).toBe(true);
    expect(box.x + box.w / 2).toBeCloseTo(room.x + room.w / 2);
    expect(box.y + box.h / 2).toBeCloseTo(room.y + room.h / 2);
    expect(fitView({ x: 0, y: 0, w: 10, h: 10 }, room, 1.5).z).toBe(1.5);
  });

  it("zooming keeps what is under the pointer there", () => {
    const from = { x: 40, y: 90, z: 0.8 };
    const to = zoomAt(from, 2, 300, 260);
    expect((300 - to.x) / to.z).toBeCloseTo((300 - from.x) / from.z);
    expect((260 - to.y) / to.z).toBeCloseTo((260 - from.y) / from.z);
  });

  it("a step nearer goes to the closest screen, not into the empty middle", () => {
    const [left, right] = [
      { x: 100, y: 200, w: 60, h: 120 },
      { x: 900, y: 200, w: 60, h: 120 },
    ];
    const middle = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
    let view = { x: 20, y: 80, z: 1 };
    const away = () => {
      const b = seen(view, left);
      return middle.x - b.x - b.w;
    };
    const before = away();
    for (let i = 0; i < 4; i++) view = zoomOnto(view, view.z * 1.5, [left, right], room);
    expect(away()).toBeLessThan(before / 8);
    // over a screen it is the usual zoom around the middle
    const over = { x: middle.x - 130, y: middle.y - 260, z: 1 };
    expect(zoomOnto(over, 2, [left], room)).toEqual(zoomAt(over, 2, middle.x, middle.y));
  });

  it("the map cannot be lost, and a small one lies in the middle", () => {
    const small = keepIn({ x: -5000, y: 5000, z: 0.2 }, map, room);
    expect(small.x + (map.w * 0.2) / 2).toBeCloseTo(room.x + room.w / 2);
    const lost = seen(keepIn({ x: -9000, y: 9000, z: 2 }, map, room), { x: 0, y: 0, ...map });
    expect(overlap(lost, room)).toBe(true);
  });

  it("a part of the map leaves no empty window beside it", () => {
    const first = fitView({ x: 0, y: 0, w: 100, h: 300 }, room);
    const box = seen(keepIn(first, map, room, 0), { x: 0, y: 0, ...map });
    expect(first.x).toBeGreaterThan(room.x);
    expect(box.x).toBeCloseTo(room.x);
  });

  it("a flight begins at its beginning and ends at its end", () => {
    const [a, b] = [
      { x: 0, y: 0, z: 0.5 },
      { x: -900, y: -300, z: 4 },
    ];
    for (const even of [true, false]) {
      expect(between(a, b, 0, even)).toEqual(a);
      const end = between(a, b, 1, even);
      expect(end.x).toBeCloseTo(b.x);
      expect(end.z).toBeCloseTo(b.z);
    }
    expect(between(a, b, 0.5).z).toBeCloseTo(Math.sqrt(0.5 * 4));
  });

  it("goes into a screen exactly", () => {
    const tile = { x: 200, y: 100, w: 50, h: 107.8 };
    const phone = { x: 90, y: 100, w: 250, h: 539 };
    const box = seen(viewOnto(tile, phone), tile);
    for (const side of ["x", "y", "w", "h"] as const) expect(box[side]).toBeCloseTo(phone[side]);
  });

  it("moves only as far as it must to show something", () => {
    const v = { x: 20, y: 80, z: 1 };
    expect(reveal(v, { x: 100, y: 100, w: 50, h: 50 }, room)).toEqual(v);
    const moved = reveal(v, { x: 1100, y: 100, w: 50, h: 50 }, room);
    expect(moved.y).toBe(v.y);
    expect(inside(seen(moved, { x: 1100, y: 100, w: 50, h: 50 }), room)).toBe(true);
  });
});

describe("the arrow keys", () => {
  const box = (id: string, x: number, y: number) => ({ id, x, y, w: 40, h: 80 });
  const all = [box("a", 0, 0), box("b", 50, 0), box("c", 100, 10), box("d", 0, 100), box("e", 300, 120)];
  const from = (id: string) => all.find((b) => b.id === id) as (typeof all)[number];

  it("go to the neighbour in the same row or column first", () => {
    expect(nextTo(from("a"), all, "right")?.id).toBe("b");
    expect(nextTo(from("b"), all, "right")?.id).toBe("c");
    expect(nextTo(from("a"), all, "down")?.id).toBe("d");
    expect(nextTo(from("d"), all, "up")?.id).toBe("a");
  });
  it("stop at the edge", () => {
    expect(nextTo(from("a"), all, "left")).toBeUndefined();
    expect(nextTo(from("e"), all, "right")).toBeUndefined();
  });
  it("reach every screen of the largest plan", () => {
    const { screens } = layoutMap(PLANS["a freight company with 120 screens"] as MapApp[], {
      w: 1000,
      h: 500,
    });
    const reached = new Set([screens[0]]);
    for (const s of reached)
      for (const way of ["left", "right", "up", "down"] as const) {
        const next = s && nextTo(s, screens, way);
        if (next) reached.add(next);
      }
    expect(reached.size).toBe(screens.length);
  });
});

describe("lines on the map", () => {
  it("the coast is one closed line without broken numbers", () => {
    const rows = [
      { x: 0, y: 0, w: 300, h: 100 },
      { x: 0, y: 90, w: 180, h: 100 },
      { x: 0, y: 180, w: 260, h: 100 },
    ];
    const line = coast(rows, 16, 6);
    expect(line).toMatch(/^M.*Z$/);
    expect(line).not.toMatch(/NaN|Infinity/);
    // four corners, and two more for each step of the right side
    expect(line.split("Q")).toHaveLength(1 + 4 + 2 * 2);
    expect(coast([], 16)).toBe("");
  });

  it("a journey has one hop less than places, and the way back is another line", () => {
    const [a, b] = [
      { x: 0, y: 0, w: 40, h: 80 },
      { x: 200, y: 0, w: 40, h: 80 },
    ];
    const [there, back] = hops([a, b, a]) as [string, string];
    expect(hops([a])).toEqual([]);
    const bow = (path: string) => Number(path.match(/Q[-\d.]+ ([-\d.]+)/)?.[1]);
    expect(bow(there)).toBeLessThan(0);
    expect(bow(back)).toBeGreaterThan(0);
  });
});

describe("the plan on the map", () => {
  it("gives the screens that wait a place of their own, after the areas", () => {
    const apps = mapApps(readPlan(freightOutline()));
    const waiting = apps.flatMap((a) => a.areas.filter((x) => x.later));
    expect(waiting.length).toBeGreaterThan(0);
    for (const a of apps) {
      const at = a.areas.findIndex((x) => x.later);
      if (at >= 0) {
        expect(at).toBe(a.areas.length - 1);
        expect(a.areas[at]?.id).toBe(laterField(a.id));
      }
    }
  });
});
