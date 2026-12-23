import { type CSSProperties, memo, useMemo } from "react";
import { cn } from "~/lib/cn";
import { appStyle } from "./Phone";
import type { PreviewBlock, PreviewModel, PreviewScreen } from "./types";

/**
 * A screen as a small picture: the phone of the stage in miniature (its band, its black edge, the screen)
 * or a page in a browser window. A few shapes gathered into one path per colour, and the title. A map of
 * 140 of these stays smooth where 140 phones drop to 5 frames a second (research-2026-12-23/README.md).
 * It has no name of its own for screen readers; the button or link around it says what it is.
 */
export interface ScreenTileProps {
  screen: PreviewScreen;
  /** The app's look. Leave it out where the page around already sets it for all tiles (the map). */
  model?: Pick<PreviewModel, "accent" | "onAccent" | "look">;
  /** A phone screen, or a web page in a browser window. */
  kind?: "phone" | "web";
  className?: string;
  style?: CSSProperties;
}

export const ScreenTile = memo(function ScreenTile({
  screen,
  model,
  kind = "phone",
  className,
  style,
}: ScreenTileProps) {
  const { width, height } = TILE_SIZE[kind];
  const web = kind === "web";
  const ink = useMemo(() => (web ? drawPage(screen) : drawScreen(screen)), [screen, web]);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={cn("block w-full", model && "app-screen", className)}
      data-dark={model?.look?.dark || undefined}
      style={model ? { ...appStyle(model as PreviewModel), background: "none", ...style } : style}
    >
      {/* the colours of the device belong to the picture, as in Phone.tsx */}
      {web ? (
        <rect width="160" height="104" rx="3.4" fill={SCREEN_PAPER} />
      ) : (
        <>
          <rect width="100" height="215.6" rx="16" fill="#c3c9d1" />
          <rect x="0.9" y="0.9" width="98.2" height="213.8" rx="15.1" fill="#07090d" />
          <rect x="3" y="3" width="94" height="209.6" rx="13" fill={SCREEN_PAPER} />
          <rect x="36.8" y="5.3" width="26.4" height="7.3" rx="3.65" fill="#07090d" />
        </>
      )}
      {ink.d.card && <path d={ink.d.card} fill="var(--app-card)" />}
      {ink.d.tint && <path d={ink.d.tint} fill="var(--app-tint)" />}
      {ink.d.accent && <path d={ink.d.accent} fill="var(--accent)" />}
      {ink.d.soft && <path d={ink.d.soft} fill="var(--app-ink)" fillOpacity="0.2" />}
      {ink.d.strong && <path d={ink.d.strong} fill="var(--app-ink)" fillOpacity="0.62" />}
      {ink.d.over && <path d={ink.d.over} fill="var(--on-accent)" fillOpacity="0.8" />}
      {ink.title && (
        <text
          x={ink.title.x}
          y={ink.title.y}
          fontSize={ink.title.size}
          fontWeight="720"
          letterSpacing="-0.03em"
          fill="var(--app-ink)"
        >
          {ink.title.text}
        </text>
      )}
    </svg>
  );
});

/** A phone is 100 by 215.6 (9 : 19.4); a web page 160 by 104. */
const TILE_SIZE = { phone: { width: 100, height: 215.6 }, web: { width: 160, height: 104 } } as const;

/** One gradient for all tiles of a map, when the page has one; plain paper otherwise. */
const SCREEN_PAPER = "var(--tile-paper, var(--app-paper))";

/** The screen inside the phone's edge: a little longer than the phone itself. */
const SCREEN_HEIGHT = 223;
type Colour = "card" | "tint" | "accent" | "soft" | "strong" | "over";

interface Ink {
  d: Partial<Record<Colour, string>>;
  title: { text: string; x: number; y: number; size: number } | null;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Gathers the shapes. It draws `scale` times smaller and `edge` further in: the screen lies inside the
 * phone. Done here and not with a transform, which would cost every tile a step of its own on the page.
 */
class Pen {
  readonly d: Partial<Record<Colour, string>> = {};
  title: Ink["title"] = null;

  constructor(
    private readonly edge = 0,
    private readonly scale = 1,
  ) {}

  private at(v: number): number {
    return r1(this.edge + v * this.scale);
  }

  box(colour: Colour, x: number, y: number, w: number, h: number, r = 0) {
    if (w <= 0 || h <= 0) return;
    const s = this.scale;
    const c = Math.min(r, w / 2, h / 2);
    const [a, b, i, j, k] = [this.at(x + c), this.at(y), r1((w - 2 * c) * s), r1((h - 2 * c) * s), r1(c * s)];
    const path =
      k > 0
        ? `M${a} ${b}h${i}a${k} ${k} 0 0 1 ${k} ${k}v${j}a${k} ${k} 0 0 1-${k} ${k}h-${i}a${k} ${k} 0 0 1-${k}-${k}v-${j}a${k} ${k} 0 0 1 ${k}-${k}z`
        : `M${a} ${b}h${i}v${r1(h * s)}h-${i}z`;
    this.d[colour] = (this.d[colour] ?? "") + path;
  }

  /** The name at the top, `room` wide: a long one is written a little smaller before it is cut off. */
  write(text: string, x: number, y: number, size: number, room: number) {
    const fits = room / (text.length * LETTER);
    const own = Math.min(size, Math.max(size * 0.78, fits));
    const words = shorten(text, Math.floor(room / (own * LETTER)));
    this.title ??= { text: words, x: this.at(x), y: this.at(y), size: r1(own * this.scale) };
  }

  dot(colour: Colour, x: number, y: number, r: number) {
    this.box(colour, x - r, y - r, 2 * r, 2 * r, r);
  }

  line(colour: Colour, x: number, y: number, w: number, h = 2.6) {
    this.box(colour, x, y, w, h, h / 2);
  }

  /** A word with its own length, so lists do not look like a barcode. */
  word(colour: Colour, text: string | undefined, x: number, y: number, most: number, h = 2.6) {
    const length = text?.trim() ? text.trim().length : 9;
    this.line(colour, x, y, Math.min(most, 6 + length * 1.7), h);
  }
}

/** How wide a letter of the title is on average, as a share of its size. */
const LETTER = 0.52;

const shorten = (text: string, most: number) =>
  text.length <= most ? text : `${text.slice(0, most - 1).trimEnd()}…`;

function drawScreen(screen: PreviewScreen): Ink {
  const pen = new Pen(3, 0.94);
  // the status bar: the time and the battery beside the camera
  pen.line("strong", 12, 6.4, 9, 2.6);
  pen.line("strong", 79, 6.4, 9, 2.6);
  pen.line("strong", 33, SCREEN_HEIGHT - 5.6, 34, 1.6);
  const tabs = screen.blocks.find((b) => b.kind === "tabs");
  const bottom = SCREEN_HEIGHT - (tabs ? 30 : 11);
  let y = 18;
  for (const block of screen.blocks) {
    if (y > bottom - 6) break;
    y = drawBlock(pen, block, 6, y, 88, bottom);
  }
  if (tabs?.kind === "tabs") {
    const top = SCREEN_HEIGHT - 28;
    pen.box("card", 5, top, 90, 17, 8.5);
    const step = 84 / tabs.items.length;
    tabs.items.forEach((_, i) => {
      const x = 8 + step * (i + 0.5);
      if (i === tabs.active) pen.box("tint", x - step / 2 + 1, top + 2, step - 2, 13, 6.5);
      pen.dot(i === tabs.active ? "accent" : "soft", x, top + 8.5, 2.6);
    });
  }
  return { d: pen.d, title: pen.title };
}

/** Draws one part `w` wide at (x, y); gives the y of the next one. */
function drawBlock(pen: Pen, block: PreviewBlock, x: number, y: number, w: number, bottom: number): number {
  const gap = 3.6;
  switch (block.kind) {
    case "appbar":
      pen.write(block.title, x + 0.5, y + 9, 8.2, w - (block.trailing ? 12 : 2));
      if (block.trailing && block.trailing !== "none")
        pen.dot(block.trailing === "avatar" ? "accent" : "card", x + w - 5, y + 6, 4.6);
      return y + 14 + gap;
    case "hero":
      pen.box("accent", x, y, w, 32, 6);
      pen.word("over", block.title, x + 6, y + 9, w * 0.5, 3.6);
      pen.line("over", x + 6, y + 16, w * 0.3, 2.2);
      return y + 32 + gap;
    case "chips": {
      let at = x;
      block.items.forEach((item, i) => {
        const width = Math.min(26, 9 + item.trim().length * 1.5);
        if (at + width > x + w) return;
        pen.box(i === (block.active ?? 0) ? "strong" : "card", at, y, width, 7.4, 3.7);
        at += width + 2.4;
      });
      return y + 7.4 + gap;
    }
    case "section":
      pen.word("strong", block.title, x + 0.5, y + 2, w * 0.6, 3.2);
      return y + 6.4 + gap;
    case "item": {
      if (y + 17 > bottom) return bottom;
      pen.box("card", x, y, w, 17, 5);
      const left = block.art ? 17 : 5;
      if (block.art) pen.box("tint", x + 2.6, y + 2.6, 11.8, 11.8, 3.6);
      pen.word("strong", block.title, x + left, y + 5, w - left - 22, 2.8);
      if (block.meta !== undefined) pen.word("soft", block.meta, x + left, y + 10.2, w - left - 26, 2.2);
      if (block.badge) pen.box("tint", x + w - 15, y + 6, 11, 5, 2.5);
      else if (block.price !== undefined || block.qty !== undefined)
        pen.line("strong", x + w - 14, y + 7, 9, 3);
      return y + 17 + gap;
    }
    case "stat": {
      const each = (w - 3) / 2;
      block.items.slice(0, 2).forEach((_, i) => {
        const at = x + i * (each + 3);
        pen.box("card", at, y, each, 18, 5);
        pen.line("soft", at + 4, y + 4.4, each * 0.5, 2.2);
        pen.line("strong", at + 4, y + 9.6, each * 0.34, 4.4);
      });
      return y + 18 + gap;
    }
    case "row":
      pen.word(
        block.strong ? "strong" : "soft",
        block.label,
        x + 1,
        y + 1.6,
        w * 0.5,
        block.strong ? 3.2 : 2.6,
      );
      pen.line(block.strong ? "strong" : "soft", x + w - 15, y + 1.6, 14, block.strong ? 3.2 : 2.6);
      return y + 6 + gap * 0.7;
    case "progress":
      pen.box("card", x, y, w, 16, 5);
      pen.word("strong", block.label, x + 4, y + 4, w * 0.5, 2.6);
      pen.line("soft", x + 4, y + 10, w - 8, 2.4);
      pen.line("accent", x + 4, y + 10, (w - 8) * Math.max(0.05, Math.min(1, block.value)), 2.4);
      return y + 16 + gap;
    case "notice":
      pen.box("tint", x, y, w, 11, 4);
      pen.dot("accent", x + 6, y + 5.5, 2);
      pen.word("strong", block.text, x + 11, y + 4.2, w - 16, 2.6);
      return y + 11 + gap;
    case "button":
      pen.box(block.tone === "secondary" ? "card" : "accent", x, y, w, 13.4, 5);
      pen.word(block.tone === "secondary" ? "strong" : "over", block.label, x + 6, y + 5.3, w * 0.5, 2.8);
      return y + 13.4 + gap;
    case "field":
      if (!block.icon) pen.word("soft", block.label, x + 0.5, y, w * 0.4, 2.2);
      pen.box("card", x, y + (block.icon ? 0 : 4.4), w, 12, 4);
      pen.word("soft", block.value, x + 4.4, y + (block.icon ? 4.8 : 9.2), w * 0.55, 2.4);
      return y + (block.icon ? 12 : 16.4) + gap;
    case "toggle":
      pen.box("card", x, y, w, 13, 5);
      pen.word("strong", block.label, x + 4, y + 5.2, w * 0.55, 2.6);
      pen.box(block.on ? "accent" : "soft", x + w - 14, y + 3.9, 10, 5.4, 2.7);
      return y + 13 + gap;
    case "calendar": {
      pen.box("card", x, y, w, 52, 5);
      const step = (w - 8) / 7;
      for (let i = 1; i < 32; i++) {
        const cx = x + 4 + step * (((i + 1) % 7) + 0.5);
        const cy = y + 6.5 + 9.6 * Math.floor((i + 1) / 7);
        const on = i === block.active;
        pen.dot(on ? "accent" : block.marked?.includes(i) ? "strong" : "soft", cx, cy, on ? 3.6 : 1.5);
      }
      return y + 52 + gap;
    }
    case "map":
      pen.box("tint", x, y, w, 62, 5);
      for (const [a, b, c, d] of [
        [0, 20, w, 3.4],
        [0, 42, w, 3.4],
        [w * 0.24, 0, 3.4, 62],
        [w * 0.66, 0, 3.4, 62],
      ] as const)
        pen.box("card", x + a, y + b, c, d);
      [
        [0.5, 0.4],
        [0.2, 0.26],
        [0.78, 0.7],
        [0.36, 0.76],
        [0.86, 0.2],
      ]
        .slice(0, block.pins ?? 3)
        .forEach(([a, b], i) => {
          pen.dot(i === 0 ? "accent" : "strong", x + w * (a ?? 0), y + 62 * (b ?? 0), i === 0 ? 4 : 2.8);
        });
      return y + 62 + gap;
    case "chat": {
      let at = y;
      for (const line of block.lines) {
        const width = line.from === "me" ? w * 0.52 : w * 0.66;
        const left = line.from === "me" ? x + w - width : x;
        pen.box(line.from === "me" ? "accent" : "card", left, at, width, 13, 5);
        pen.line(line.from === "me" ? "over" : "soft", left + 4.5, at + 5.2, width * 0.62, 2.4);
        at += 13 + gap;
      }
      return at;
    }
    case "chart": {
      pen.box("card", x, y, w, 40, 5);
      pen.word("soft", block.label, x + 4, y + 4.4, w * 0.45, 2.4);
      const step = (w - 8) / block.values.length;
      block.values.forEach((v, i) => {
        const h = Math.max(2, Math.min(1, v) * 25);
        pen.box(
          i === block.values.length - 1 ? "accent" : "tint",
          x + 4 + step * i + step * 0.14,
          y + 36 - h,
          step * 0.72,
          h,
          1.6,
        );
      });
      return y + 40 + gap;
    }
    case "tabs":
      return y;
  }
}

/** A web page: its menu at the side, the title, figures in a row, then a table beside the details. */
function drawPage(screen: PreviewScreen): Ink {
  const pen = new Pen();
  pen.box("card", 0, 0, 160, 9);
  for (const [i, c] of (["soft", "soft", "soft"] as const).entries()) pen.dot(c, 5 + i * 4.4, 4.5, 1.3);
  pen.box("soft", 50, 2.8, 60, 3.4, 1.7);
  pen.box("tint", 0, 9, 30, 95);
  pen.line("accent", 5, 15, 13, 3);
  const tabs = screen.blocks.find((b) => b.kind === "tabs");
  const active = tabs?.kind === "tabs" ? tabs.active : 0;
  for (let i = 0; i < 6; i++) {
    if (i === active) pen.box("card", 3, 23.4 + i * 8, 24, 6.4, 2);
    pen.line(i === active ? "strong" : "soft", 6, 25.6 + i * 8, 12 + ((i * 5) % 8), 2);
  }
  const bar = screen.blocks.find((b) => b.kind === "appbar");
  const name = bar?.kind === "appbar" ? bar.title : screen.name;
  pen.write(name, 36, 20, 7, 95);
  pen.box("accent", 134, 13.4, 20, 7.6, 2.4);
  let y = 27;
  const stats = screen.blocks.find((b) => b.kind === "stat" || b.kind === "progress");
  if (stats) {
    for (let i = 0; i < 4; i++) {
      pen.box("card", 36 + i * 30.2, y, 27.4, 13, 2.4);
      pen.line("soft", 39 + i * 30.2, y + 3, 11, 1.7);
      pen.line("strong", 39 + i * 30.2, y + 7, 8, 3);
    }
    y += 16.4;
  }
  const picture = screen.blocks.find((b) => ["map", "chart", "calendar", "chat"].includes(b.kind));
  const main = 74;
  pen.box("card", 36, y, main, 100 - y, 2.4);
  if (picture?.kind === "chart") {
    const step = (main - 8) / picture.values.length;
    picture.values.forEach((v, i) => {
      const h = Math.max(2, Math.min(1, v) * (86 - y));
      pen.box(
        i === picture.values.length - 1 ? "accent" : "tint",
        40 + step * i + step * 0.14,
        96 - h,
        step * 0.72,
        h,
        1.2,
      );
    });
  } else if (picture?.kind === "map") {
    pen.box("tint", 38, y + 2, main - 4, 96 - y, 1.6);
    pen.box("card", 38, y + 18, main - 4, 2.4);
    pen.box("card", 62, y + 2, 2.4, 96 - y);
    pen.box("card", 92, y + 2, 2.4, 96 - y);
    pen.dot("accent", 72, y + 26, 3);
    pen.dot("strong", 50, y + 14, 2);
    pen.dot("strong", 98, y + 34, 2);
  } else {
    for (let row = 0; y + 4 + row * 7 < 97; row++) {
      const at = y + 4 + row * 7;
      pen.line(row === 0 ? "soft" : "strong", 40, at, 16 + ((row * 7) % 12), 1.9);
      pen.line("soft", 70, at, 12, 1.9);
      if (row > 0) pen.box("tint", 94, at - 1.1, 11, 4, 2);
    }
  }
  pen.box("card", 113, y, 41.4, 100 - y, 2.4);
  for (let row = 0; y + 4 + row * 6.4 < 88; row++) {
    pen.line("soft", 117, y + 4 + row * 6.4, 12, 1.8);
    pen.line("strong", 137, y + 4 + row * 6.4, 13 - ((row * 3) % 6), 1.8);
  }
  pen.box("accent", 117, 90.6, 33.4, 6.4, 2);
  return { d: pen.d, title: pen.title };
}
