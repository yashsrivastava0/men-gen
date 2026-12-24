/**
 * Where every screen lies on the map: a pure function of the plan and the shape of the window.
 *
 * The screens of an area stand together on a field, the fields of an app lie in rows on one piece of land,
 * and the lands beside or under each other. Of all such arrangements the one with the largest screens
 * wins, so everything can be seen at once without wasting the window. One map unit is one pixel when the
 * whole map is fitted.
 *
 * It happens in two parts, so the map stays the same map when the plan grows: `arrange` decides who stands
 * next to whom, `place` turns that into positions. A screen that comes later only needs the second part.
 */

export interface Size {
  w: number;
  h: number;
}
export interface Box extends Size {
  x: number;
  y: number;
}

export type TileKind = "phone" | "web";

export interface MapArea {
  id: string;
  name: string;
  /** Screen ids, in the order of the plan. */
  screens: readonly string[];
  /** The place of the screens that wait for a later version. */
  later?: boolean;
}

export interface MapApp {
  id: string;
  name: string;
  kind: TileKind;
  areas: readonly MapArea[];
}

/** Which apps lie beside each other and which under each other. */
type Floor = { app: string } | { beside: boolean; parts: [Floor, Floor] };

export interface Arrangement {
  /** How wide a phone is, in map units. Everything else follows from it. */
  screen: number;
  floor: Floor;
  /** For every app its rows of areas, and for every area how many screens stand side by side. */
  apps: Record<string, { rows: string[][]; across: Record<string, number> }>;
}

export interface PlacedArea extends Box {
  id: string;
  appId: string;
  name: string;
  later: boolean;
  count: number;
  /** The strip for its name, above its screens. */
  head: number;
}

export interface PlacedApp extends Box {
  id: string;
  name: string;
  kind: TileKind;
  count: number;
  head: number;
  /** The outline of its land: one box per row of areas, from the top down. */
  rows: Box[];
}

export interface PlacedScreen extends Box {
  id: string;
  areaId: string;
  appId: string;
  kind: TileKind;
}

export interface MapLayout extends Size {
  /** How wide a phone is, in map units. */
  screen: number;
  /** The water between two lands, and the room between the edge of a field and its screens. */
  sea: number;
  pad: number;
  /** The room under a screen for its name. */
  name: number;
  apps: PlacedApp[];
  areas: PlacedArea[];
  screens: PlacedScreen[];
}

/** A phone is 9 by 19.4; a page 16 by 10.4 and about twice as wide as a phone (as in ScreenTile). */
const SHAPE = { phone: { w: 1, h: 215.6 / 100 }, web: { w: 1.9, h: (1.9 * 104) / 160 } } as const;

/** The largest a screen gets on a map: with a handful of screens it is a map, not a wall of phones. */
const LARGEST = 118;
const SMALLEST = 9;

/** How high the name of a screen is when it takes two lines (map.css). */
export const TWO_LINES = 38;

/** All the distances, from the width of a phone. Names need a readable size, whatever the map's. */
function measures(screen: number, several: boolean) {
  const small = screen < 56;
  return {
    /** Between two screens, and the room under one for its name. */
    gap: screen * 0.2,
    name: Math.max(screen * 0.46, Math.min(TWO_LINES + 1, (screen - 40) * 2.2)),
    /** Inside a field; between two fields. */
    pad: Math.max(6, screen * 0.17),
    lane: Math.max(5, screen * 0.09),
    /** One line of an area's name, and how wide a letter of it is. */
    line: small ? 17 : 20,
    letter: small ? 6.9 : 7.9,
    /** The land around the fields, the water between two lands, the strip for an app's name. */
    shore: Math.max(6, screen * 0.1),
    sea: Math.max(28, screen * 0.42),
    title: several ? (small ? 30 : 38) : 0,
  };
}
type Measures = ReturnType<typeof measures>;

/** An area with an odd number of screens has room for one more: a new one moves nothing. */
const roomFor = (n: number) => (n > 4 && n % 2 === 1 ? n + 1 : n);

/** A field with `across` screens side by side: its width, the strip for its name, and the rest. */
function field(area: MapArea, kind: TileKind, across: number, screen: number, m: Measures) {
  const tile = { w: SHAPE[kind].w * screen, h: SHAPE[kind].h * screen };
  const down = Math.ceil(roomFor(area.screens.length) / across);
  // a name of several words may take two lines; the field is never narrower than that needs
  const wide = (n: number) => n * m.letter + 2 * m.pad;
  const letters = area.name.length + 3; // with the number of its screens
  const longest = Math.max(...area.name.split(/\s+/).map((word) => word.length));
  const least = Math.max(wide(longest + 2.5), wide(letters * 0.62));
  const needed = Math.max(across * tile.w + (across - 1) * m.gap + 2 * m.pad, least);
  // a little wider is better than a second line, which costs the whole row its height
  const w = wide(letters) < needed * 1.25 ? Math.max(needed, wide(letters)) : needed;
  const lines = wide(letters) > w ? 2 : 1;
  return {
    w,
    head: m.pad * 0.6 + lines * m.line + 4,
    body: down * (tile.h + m.name) + m.pad * 0.4,
    tile,
  };
}

/** How wide an app's land has to be for its name, its icon and its number of screens. */
const titleRoom = (app: MapApp, m: Measures) => (m.title > 0 ? app.name.length * m.letter * 1.15 + 76 : 0);

// ---- who stands next to whom ----------------------------------------------------------------------------

interface Row {
  from: number;
  to: number;
  across: number[];
}
interface Shape extends Size {
  rows: Row[];
}
interface Stack extends Size {
  cost: number;
  row: Row;
  before: number;
}

/** The lowest way to put an app's areas, in their order, into rows no wider than `room`. */
function stack(app: MapApp, room: number, screen: number, m: Measures): Shape | null {
  const { areas, kind } = app;
  const most = Math.max(...areas.map((a) => roomFor(a.screens.length)), 1);
  // best[n]: the best rows for the areas up to and including n
  const best: (Stack | null)[] = [];
  for (let to = 0; to < areas.length; to++) {
    best[to] = null;
    for (let high = 1; high <= Math.min(most, 6); high++) {
      const across: number[] = [];
      let [w, head, body] = [-m.lane, 0, 0];
      for (let from = to; from >= 0; from--) {
        const area = areas[from] as MapArea;
        const n = Math.ceil(roomFor(area.screens.length) / high);
        const f = field(area, kind, n, screen, m);
        across.unshift(n);
        w += f.w + m.lane;
        head = Math.max(head, f.head);
        body = Math.max(body, f.body);
        if (w > room) break;
        const before = from === 0 ? { cost: 0, w: 0, h: -m.lane } : best[from - 1];
        if (!before) continue;
        // low first; between equals, full rows look calmer than half empty ones
        const cost = before.cost + head + body + m.lane + ((room - w) / room) * screen * 0.35;
        if (cost < (best[to]?.cost ?? Number.POSITIVE_INFINITY))
          best[to] = {
            cost,
            w: Math.max(before.w, w),
            h: before.h + m.lane + head + body,
            row: { from, to, across: [...across] },
            before: from - 1,
          };
      }
    }
  }
  const end = best[areas.length - 1];
  if (!end) return null;
  const rows: Row[] = [];
  for (let at: Stack | null | undefined = end; at; at = best[at.before]) rows.unshift(at.row);
  return { rows, w: Math.max(end.w + 2 * m.shore, titleRoom(app, m)), h: end.h + 2 * m.shore + m.title };
}

/** The useful shapes an app can take, from tall and narrow to low and wide. */
function shapes(app: MapApp, window: Size, screen: number, m: Measures): Shape[] {
  const widest = window.w - 2 * m.shore;
  const step = SHAPE[app.kind].w * screen + m.gap;
  const found: Shape[] = [];
  for (let room = step + 2 * m.pad; ; room += step) {
    const shape = stack(app, Math.min(room, widest), screen, m);
    if (shape && shape.h < (found.at(-1)?.h ?? Number.POSITIVE_INFINITY) - 0.5) found.push(shape);
    if (room >= widest) return found;
  }
}

/** One app in one shape, or two plots next to each other. */
type Plot = Size & ({ app: MapApp; rows: Row[] } | { beside: boolean; parts: [Plot, Plot] });

/** The plots that fit, without those that another one beats in both directions. */
function useful(plots: Plot[], window: Size): Plot[] {
  const inside = plots.filter((p) => p.w <= window.w + 0.5 && p.h <= window.h + 0.5);
  const kept: Plot[] = [];
  for (const p of inside.sort((a, b) => a.w - b.w || a.h - b.h))
    if (p.h < (kept.at(-1)?.h ?? Number.POSITIVE_INFINITY) - 0.5) kept.push(p);
  return kept;
}

/** All apps in their order, beside or under each other, with screens this wide; null if too large. */
function join(apps: readonly MapApp[], window: Size, screen: number): Plot | null {
  const m = measures(screen, apps.length > 1);
  const known = new Map<number, Plot[]>();
  const plots = (from: number, to: number): Plot[] => {
    const key = from * apps.length + to;
    const before = known.get(key);
    if (before) return before;
    const app = apps[from] as MapApp;
    const all: Plot[] = from === to ? shapes(app, window, screen, m).map((s) => ({ app, ...s })) : [];
    for (let cut = from; cut < to; cut++)
      for (const a of plots(from, cut))
        for (const b of plots(cut + 1, to)) {
          const wide = a.w + m.sea + b.w;
          const high = a.h + m.sea + b.h;
          if (wide <= window.w) all.push({ w: wide, h: Math.max(a.h, b.h), beside: true, parts: [a, b] });
          if (high <= window.h) all.push({ w: Math.max(a.w, b.w), h: high, beside: false, parts: [a, b] });
        }
    const kept = useful(all, window);
    known.set(key, kept);
    return kept;
  };
  // of those that fit, the one closest to the window's own shape
  const slack = (p: Plot) => (window.w - p.w) / window.w + (window.h - p.h) / window.h;
  return plots(0, apps.length - 1).sort((a, b) => slack(a) - slack(b))[0] ?? null;
}

const filled = (apps: readonly MapApp[]) => apps.filter((a) => a.areas.some((x) => x.screens.length > 0));

export function arrange(all: readonly MapApp[], window: Size): Arrangement {
  const apps = filled(all);
  const out: Arrangement = { screen: LARGEST, floor: { app: "" }, apps: {} };
  if (apps.length === 0) return out;
  let plot = join(apps, window, LARGEST);
  if (!plot) {
    let [low, high] = [SMALLEST, LARGEST];
    while (high - low > 0.5) {
      const middle = (low + high) / 2;
      const fits = join(apps, window, middle);
      if (fits) [plot, low] = [fits, middle];
      else high = middle;
    }
    out.screen = low;
  }
  // too much for this window at any size: as high as it gets, and the person moves the map
  plot ??= join(apps, { w: Math.max(window.w, 600), h: Number.MAX_SAFE_INTEGER }, out.screen);
  const read = (p: Plot): Floor => {
    if ("parts" in p) return { beside: p.beside, parts: [read(p.parts[0]), read(p.parts[1])] };
    const { areas, id } = p.app;
    const rows = p.rows.map((r) => areas.slice(r.from, r.to + 1).map((a) => a.id));
    const across = p.rows.flatMap((r, i) => (rows[i] ?? []).map((area, k) => [area, r.across[k] ?? 1]));
    out.apps[id] = { rows, across: Object.fromEntries(across) };
    return { app: id };
  };
  if (plot) out.floor = read(plot);
  return out;
}

// ---- positions ----------------------------------------------------------------------------------------------

/** The arrangement as it is for this plan: new areas get a row of their own, empty ones are gone. */
function rowsNow(app: MapApp, arranged: Arrangement["apps"][string] | undefined): MapArea[][] {
  const waiting = new Map(app.areas.filter((a) => a.screens.length > 0).map((a) => [a.id, a]));
  const rows = (arranged?.rows ?? []).map((ids) =>
    ids.flatMap((id) => {
      const area = waiting.get(id);
      waiting.delete(id);
      return area ? [area] : [];
    }),
  );
  return [...rows, ...[...waiting.values()].map((a) => [a])].filter((r) => r.length > 0);
}

export function place(all: readonly MapApp[], arrangement: Arrangement): MapLayout {
  const { screen } = arrangement;
  const apps = filled(all);
  const m = measures(screen, apps.length > 1);
  const out: MapLayout = {
    w: 0,
    h: 0,
    screen,
    sea: m.sea,
    pad: m.pad,
    name: m.name,
    apps: [],
    areas: [],
    screens: [],
  };

  /** Puts one app down with its corner at (x, y), and says how much room it took. */
  const land = (app: MapApp, x: number, y: number): Size => {
    const arranged = arrangement.apps[app.id];
    const rows = rowsNow(app, arranged).map((areas) => {
      const fields = areas.map((area) => {
        const across = arranged?.across[area.id] ?? Math.min(area.screens.length, 6);
        return { area, across, ...field(area, app.kind, across, screen, m) };
      });
      const head = Math.max(...fields.map((f) => f.head));
      return {
        fields,
        head,
        h: head + Math.max(...fields.map((f) => f.body)),
        w: fields.reduce((sum, f) => sum + f.w, 0) + (fields.length - 1) * m.lane,
      };
    });
    const widest = Math.max(...rows.map((r) => r.w), titleRoom(app, m) - 2 * m.shore);
    const outline: Box[] = [];
    let top = y + m.title + m.shore;
    for (const row of rows) {
      // a nearly full row ends where the others do; a short one keeps its own length
      const spare = widest - row.w;
      const more = rows.length === 1 || spare < widest * 0.16 ? spare / row.fields.length : 0;
      let left = x + m.shore;
      for (const { area, across, w, tile } of row.fields) {
        out.areas.push({
          id: area.id,
          appId: app.id,
          name: area.name,
          later: Boolean(area.later),
          count: area.screens.length,
          head: row.head,
          x: left,
          y: top,
          w: w + more,
          h: row.h,
        });
        area.screens.forEach((id, i) => {
          out.screens.push({
            id,
            areaId: area.id,
            appId: app.id,
            kind: app.kind,
            x: left + m.pad + (i % across) * (tile.w + m.gap),
            y: top + row.head + Math.floor(i / across) * (tile.h + m.name),
            ...tile,
          });
        });
        left += w + more + m.lane;
      }
      // the app's name stands on its land as well, above the first row
      const first = outline.length === 0;
      const above = m.shore + (first ? m.title : 0);
      const long = left - m.lane + m.shore - x;
      outline.push({
        x,
        y: top - above,
        w: first ? Math.max(long, titleRoom(app, m)) : long,
        h: row.h + above + m.shore,
      });
      top += row.h + m.lane;
    }
    const size = { w: Math.max(...outline.map((r) => r.w)), h: top - m.lane + m.shore - y };
    out.apps.push({
      id: app.id,
      name: app.name,
      kind: app.kind,
      count: app.areas.reduce((sum, a) => sum + a.screens.length, 0),
      head: m.title,
      rows: outline,
      x,
      y,
      ...size,
    });
    return size;
  };

  const waiting = new Map(apps.map((a) => [a.id, a]));
  const put = (floor: Floor, x: number, y: number): Size => {
    if ("app" in floor) {
      const app = waiting.get(floor.app);
      waiting.delete(floor.app);
      return app ? land(app, x, y) : { w: -m.sea, h: -m.sea };
    }
    const [first, second] = floor.parts;
    const a = put(first, x, y);
    if (floor.beside) {
      const b = put(second, x + a.w + m.sea, y);
      return { w: a.w + m.sea + b.w, h: Math.max(a.h, b.h) };
    }
    const b = put(second, x, y + a.h + m.sea);
    return { w: Math.max(a.w, b.w), h: a.h + m.sea + b.h };
  };
  const size = put(arrangement.floor, 0, 0);
  // an app the arrangement does not know yet lies under the others
  for (const app of waiting.values()) {
    const more = land(app, 0, size.h + m.sea);
    size.w = Math.max(size.w, more.w);
    size.h += m.sea + more.h;
  }
  return Object.assign(out, { w: Math.max(0, size.w), h: Math.max(0, size.h) });
}

/** Both parts at once, for a plan seen for the first time. */
export const layoutMap = (apps: readonly MapApp[], window: Size): MapLayout =>
  place(apps, arrange(apps, window));
