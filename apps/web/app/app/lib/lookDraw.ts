/**
 * The person's own main screen, drawn in a look: a few rectangles, circles and words in a 200 × 360 space.
 * Pure, so it is tested without a browser; components/questions/LookScreen.tsx paints it.
 */
import type { Drawn, Palette, ScreenSketch } from "~/session/types";

export type Shape =
  | { k: "rect"; x: number; y: number; w: number; h: number; r: number; fill: string }
  | { k: "circle"; x: number; y: number; r: number; fill: string }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; width: number }
  | {
      k: "text";
      x: number;
      y: number;
      size: number;
      fill: string;
      text: string;
      bold?: boolean;
      middle?: boolean;
    };

export const WIDTH = 200;
export const HEIGHT = 360;

export const LAYOUTS = [
  "one_large",
  "picture_cards",
  "list",
  "grid",
  "map",
  "timeline",
  "dashboard",
] as const;
export type Layout = (typeof LAYOUTS)[number];

/** A layout we do not know is drawn as a list. */
export const layoutOf = (name: string | undefined): Layout =>
  (LAYOUTS as readonly string[]).includes(name ?? "") ? (name as Layout) : "list";

/** The colours before anybody has picked any: quiet ones, so the style alone is compared. */
const PLAIN: Record<"light" | "dark", Palette> = {
  light: {
    name: "",
    ground: "#f5f6f8",
    card: "#ffffff",
    text: "#17212b",
    quietText: "#5a6673",
    main: "#3a6ea5",
    textOnMain: "#ffffff",
    second: "#dfe7f0",
    textOnSecond: "#17212b",
  },
  dark: {
    name: "",
    ground: "#12161c",
    card: "#1d242d",
    text: "#f1f4f8",
    quietText: "#a9b4c0",
    main: "#8ab6e8",
    textOnMain: "#0e1a26",
    second: "#2c3947",
    textOnSecond: "#f1f4f8",
  },
};

export const coloursOf = (drawn: Drawn): Palette => drawn.colours ?? PLAIN[drawn.dark ? "dark" : "light"];

/** Several looks on top of each other: what a later one says wins. */
export const combine = (...looks: (Drawn | undefined)[]): Drawn =>
  looks.reduce<Drawn>((all, one) => Object.assign(all, one ?? {}), {});

/** A word cut to the room it has; the average letter is a bit over half the size wide. */
export function cut(text: string, width: number, size: number): string {
  const most = Math.max(2, Math.floor(width / (size * 0.56)));
  return text.length <= most ? text : `${text.slice(0, most - 1).trimEnd()}…`;
}

export function drawLook(sketch: ScreenSketch, drawn: Drawn = {}): Shape[] {
  const c = coloursOf(drawn);
  const round = drawn.round ?? 1;
  const r = round === 0 ? 0 : round === 1 ? 9 : 18;
  const density = drawn.density ?? "balanced";
  const gap = density === "calm" ? 12 : density === "full" ? 5 : 8;
  const rows = density === "calm" ? 3 : density === "full" ? 5 : 4;
  const layout = layoutOf(drawn.layout || sketch.layout);
  const out: Shape[] = [];
  const rect = (x: number, y: number, w: number, h: number, fill: string, radius = r) =>
    out.push({ k: "rect", x, y, w, h, r: Math.min(radius, w / 2, h / 2), fill });
  const circle = (x: number, y: number, radius: number, fill: string) =>
    out.push({ k: "circle", x, y, r: radius, fill });
  const words = (
    x: number,
    y: number,
    text: string,
    size: number,
    fill: string,
    width: number,
    opts: { bold?: boolean; middle?: boolean } = {},
  ) => {
    if (text) out.push({ k: "text", x, y, size, fill, text: cut(text, width, size), ...opts });
  };
  const item = (i: number) => sketch.items[i % Math.max(1, sketch.items.length)] ?? "";
  const detail = (i: number) => sketch.details[i % Math.max(1, sketch.details.length)] ?? "";
  /** A grey bar where there is no word to write. */
  const bar = (x: number, y: number, w: number) => rect(x, y, w, 6, c.second, 3);
  const line = (
    x: number,
    y: number,
    text: string,
    size: number,
    fill: string,
    width: number,
    bold = false,
  ) => (text ? words(x, y, text, size, fill, width, { bold }) : bar(x, y - 6, width * 0.6));

  rect(0, 0, WIDTH, HEIGHT, c.ground, round === 0 ? 4 : 18);
  words(14, 30, sketch.title, 15, c.text, 172, { bold: true });

  const top = 44;
  const places = sketch.places.slice(0, 4);
  const barTop = places.length ? 322 : HEIGHT - 8;
  const action = sketch.action;
  const bottom = action ? barTop - 44 : barTop - 8;
  const height = bottom - top;

  if (layout === "one_large") {
    rect(12, top, 176, height, c.card);
    rect(20, top + 8, 160, height - 70, c.second);
    circle(100, top + 8 + (height - 70) / 2, 28, c.main);
    line(24, bottom - 36, item(0), 14, c.text, 152, true);
    line(24, bottom - 18, detail(0), 10, c.quietText, 152);
  } else if (layout === "picture_cards" || layout === "grid") {
    const cols = layout === "grid" ? 3 : 2;
    const across = layout === "grid" ? (density === "calm" ? 2 : rows - 1) : density === "full" ? 3 : 2;
    const w = (176 - gap * (cols - 1)) / cols;
    const h = (height - gap * (across - 1)) / across;
    for (let i = 0; i < cols * across; i++) {
      const x = 12 + (i % cols) * (w + gap);
      const y = top + Math.floor(i / cols) * (h + gap);
      rect(x, y, w, h, c.card);
      rect(x + 4, y + 4, w - 8, h - (layout === "grid" ? 20 : 34), c.second, r - 3);
      line(
        x + 7,
        y + h - (layout === "grid" ? 6 : 18),
        item(i),
        layout === "grid" ? 8 : 10,
        c.text,
        w - 10,
        true,
      );
      if (layout === "picture_cards") line(x + 7, y + h - 6, detail(i), 8, c.quietText, w - 10);
    }
  } else if (layout === "map") {
    rect(12, top, 176, height, c.second);
    const road = (x1: number, y1: number, x2: number, y2: number) =>
      out.push({ k: "line", x1, y1, x2, y2, stroke: c.ground, width: 7 });
    road(12, top + height * 0.3, 188, top + height * 0.52);
    road(64, top, 92, bottom);
    road(12, top + height * 0.74, 188, top + height * 0.68);
    road(142, top, 122, bottom);
    for (const [x, y] of [
      [46, 0.18],
      [116, 0.38],
      [78, 0.6],
      [158, 0.3],
    ] as const) {
      circle(x, top + height * y, 8, c.main);
      circle(x, top + height * y, 3, c.textOnMain);
    }
    rect(20, bottom - 56, 160, 48, c.card);
    line(30, bottom - 36, item(0), 12, c.text, 140, true);
    line(30, bottom - 18, detail(0), 9, c.quietText, 140);
  } else if (layout === "dashboard") {
    for (let i = 0; i < 2; i++) {
      const x = 12 + i * (88 + gap / 2);
      rect(x, top, 88 - gap / 4, 70, c.card);
      line(x + 9, top + 18, item(i), 9, c.quietText, 74);
      for (let n = 0; n < 5; n++) {
        const h = 10 + ((n * 7 + i * 11) % 25);
        rect(x + 10 + n * 13, top + 60 - h, 8, h, n === 4 ? c.main : c.second, 2);
      }
    }
    const h = (height - 78 - gap * (rows - 2)) / (rows - 1);
    for (let i = 0; i < rows - 1; i++) {
      const y = top + 78 + i * (h + gap);
      rect(12, y, 176, h, c.card);
      line(22, y + h / 2 + 4, item(i + 2), 11, c.text, 130, true);
      circle(174, y + h / 2, 4, c.main);
    }
  } else {
    const timeline = layout === "timeline";
    const h = (height - gap * (rows - 1)) / rows;
    if (timeline)
      out.push({ k: "line", x1: 22, y1: top + 6, x2: 22, y2: bottom - 6, stroke: c.second, width: 3 });
    for (let i = 0; i < rows; i++) {
      const y = top + i * (h + gap);
      const x = timeline ? 36 : 12;
      rect(x, y, 188 - x, h, c.card);
      if (timeline) circle(22, y + h / 2, 6, c.main);
      else circle(30, y + h / 2, Math.min(11, h / 2 - 4), c.second);
      const at = timeline ? 46 : 48;
      const room = 180 - at;
      line(at, y + h / 2 - (h > 34 ? 2 : -4), item(i), 11, c.text, room, true);
      if (h > 34) line(at, y + h / 2 + 12, detail(i), 9, c.quietText, room);
    }
  }

  if (action) {
    rect(12, barTop - 38, 176, 30, c.main, round === 2 ? 15 : r);
    words(100, barTop - 19, action, 12, c.textOnMain, 160, { bold: true, middle: true });
  }
  if (places.length) {
    rect(0, barTop, WIDTH, HEIGHT - barTop, c.card, 0);
    const w = WIDTH / places.length;
    places.forEach((place, i) => {
      const x = w * i + w / 2;
      circle(x, barTop + 11, 5, i === 0 ? c.main : c.second);
      words(x, barTop + 29, place, 9, i === 0 ? c.text : c.quietText, w - 4, { middle: true });
    });
  }
  return out;
}

/** The swatches that say which colours these are, in the order of their roles. */
export const swatches = (p: Palette): string[] => [p.ground, p.card, p.text, p.main, p.second];
