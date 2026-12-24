import { type CSSProperties, memo, useMemo } from "react";
import { cn } from "~/lib/cn";
import { appStyle } from "./Phone";
import type { PreviewBlock, PreviewModel, PreviewScreen } from "./types";
import { layOut, type Of, type Piece } from "./webPage";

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

/** Where the content of a web page begins, how wide it is, and where the window ends. */
const PAGE = { left: 36, wide: 118.4, foot: 101 } as const;

/** A web page, laid out as in its window (webPage.ts): the menu, the title, figures, a table, facts. */
function drawPage(screen: PreviewScreen): Ink {
  const page = layOut(screen);
  const pen = new Pen();
  pen.box("card", 0, 0, 160, 9);
  for (let i = 0; i < 3; i++) pen.dot("soft", 5 + i * 4.4, 4.5, 1.3);
  pen.box("soft", 50, 2.8, 60, 3.4, 1.7);
  pen.box("tint", 0, 9, 30, 95);
  pen.line("accent", 5, 15, 13, 3);
  for (let i = 0; i < 6; i++) {
    const active = i === (page.menu?.active ?? 0);
    if (active) pen.box("card", 3, 23.4 + i * 8, 24, 6.4, 2);
    pen.line(active ? "strong" : "soft", 6, 25.6 + i * 8, 12 + ((i * 5) % 8), 2);
  }
  pen.write(page.title, PAGE.left, 20, 7, page.action ? 95 : PAGE.wide);
  if (page.action) pen.box("accent", 134, 13.4, 20, 7.6, 2.4);
  let y = 27;
  const figures = Math.min(4, page.figures.length);
  for (let i = 0; i < figures; i++) {
    const each = (PAGE.wide + 3) / figures;
    const x = PAGE.left + i * each;
    pen.box("card", x, y, each - 3, 13, 2.4);
    pen.line("soft", x + 3, y + 3, 11, 1.7);
    pen.line("strong", x + 3, y + 7, 8, 3);
  }
  if (figures > 0) y += 16.4;
  const beside = page.side.length > 0;
  drawColumn(pen, page.main, PAGE.left, y, beside ? 75 : PAGE.wide);
  if (beside) drawColumn(pen, page.side, 114.4, y, 40);
  return { d: pen.d, title: pen.title };
}

function drawColumn(pen: Pen, pieces: readonly Piece[], x: number, top: number, w: number) {
  let y = top;
  for (const { title, blocks } of pieces) {
    if (title !== undefined) {
      pen.word("strong", title, x, y + 0.6, w * 0.5, 2.2);
      y += 5.4;
    }
    if (y > PAGE.foot - 6) return;
    y = drawPiece(pen, blocks, x, y, w) + 3;
  }
}

/** Lines under each other on one card, as many as there is room for; gives the y of its lower edge. */
function drawLines(
  pen: Pen,
  many: number,
  x: number,
  y: number,
  w: number,
  line: (at: number, i: number) => void,
) {
  const shown = Math.min(many, Math.floor((PAGE.foot - y - 1) / 7));
  pen.box("card", x, y, w, shown * 7 + 1, 2.4);
  for (let i = 0; i < shown; i++) line(y + 3.2 + i * 7, i);
  return y + shown * 7 + 1;
}

/** Neighbours of one kind, `w` wide at (x, y); gives the y of their lower edge. */
function drawPiece(pen: Pen, blocks: readonly PreviewBlock[], x: number, y: number, w: number): number {
  const first = blocks[0];
  const room = PAGE.foot - y;
  switch (first?.kind) {
    case "item":
      return drawLines(pen, blocks.length, x, y, w, (at, i) => {
        const b = blocks[i] as Of<"item">;
        // a sketch has no words here: lines of different lengths, so it does not look like a barcode
        if (b.title) pen.word("strong", b.title, x + 4, at, w * 0.34, 1.9);
        else pen.line("strong", x + 4, at, 14 + ((i * 7) % 12), 1.9);
        pen.line("soft", x + w * 0.46, at, 10 + ((i * 5) % 7), 1.9);
        if (b.badge !== undefined) pen.box("tint", x + w - 15, at - 1.1, 11, 4, 2);
        else if (b.price !== undefined) pen.line("strong", x + w - 13, at, 9, 1.9);
      });
    case "row":
      return drawLines(pen, blocks.length, x, y, w, (at, i) => {
        const b = blocks[i] as Of<"row">;
        pen.word(b.strong ? "strong" : "soft", b.label, x + 4, at, w * 0.42, 1.8);
        pen.line("strong", x + w - 16 + ((i * 3) % 6), at, 12 - ((i * 3) % 6), 1.8);
      });
    case "toggle":
      return drawLines(pen, blocks.length, x, y, w, (at, i) => {
        const b = blocks[i] as Of<"toggle">;
        pen.word("strong", b.label, x + 4, at, w * 0.5, 1.8);
        pen.box(b.on ? "accent" : "soft", x + w - 11, at - 1, 7, 3.8, 1.9);
      });
    case "field": {
      const each = (w - 3) / 2;
      blocks.forEach((b, i) => {
        const at = y + Math.floor(i / 2) * 13;
        if (b.kind !== "field" || at + 11 > PAGE.foot) return;
        const left = x + (i % 2) * (each + 3);
        pen.word("soft", b.label, left + 0.5, at, each * 0.6, 1.7);
        pen.box("card", left, at + 3.4, b.icon ? w : each, 7.4, 2);
        if (b.value) pen.word("strong", b.value, left + 3, at + 6.2, each * 0.6, 1.8);
      });
      return y + Math.ceil(blocks.length / 2) * 13 - 2;
    }
    case "hero":
      pen.box("accent", x, y, w, 15, 2.4);
      pen.word("over", first.title, x + 4, y + 4, w * 0.5, 2.6);
      pen.line("over", x + 4, y + 9.4, w * 0.36, 1.7);
      return y + 15;
    case "chart": {
      const h = Math.min(34, room);
      const step = (w - 8) / first.values.length;
      pen.box("card", x, y, w, h, 2.4);
      first.values.forEach((v, i) => {
        const high = Math.max(2, Math.min(1, v) * (h - 8));
        const colour = i === first.values.length - 1 ? "accent" : "tint";
        pen.box(colour, x + 4 + step * (i + 0.14), y + h - 3 - high, step * 0.72, high, 1.2);
      });
      return y + h;
    }
    case "map": {
      const h = Math.min(44, room);
      pen.box("tint", x, y, w, h, 2.4);
      for (const part of [0.34, 0.72]) {
        pen.box("card", x, y + h * part, w, 2.2);
        pen.box("card", x + w * part, y, 2.2, h);
      }
      pen.dot("accent", x + w * 0.5, y + h * 0.5, 3);
      pen.dot("strong", x + w * 0.2, y + h * 0.24, 2);
      pen.dot("strong", x + w * 0.84, y + h * 0.66, 2);
      return y + h;
    }
    case "chips":
      first.items.forEach((_, i) => {
        pen.box(i === (first.active ?? 0) ? "strong" : "card", x + i * 14, y, 12, 4.8, 2.4);
      });
      return y + 4.8;
    case "progress":
      pen.box("card", x, y, w, 11, 2.4);
      pen.word("strong", first.label, x + 4, y + 2.8, w * 0.5, 1.9);
      pen.line("soft", x + 4, y + 7, w - 8, 1.7);
      pen.line("accent", x + 4, y + 7, (w - 8) * Math.max(0.05, Math.min(1, first.value)), 1.7);
      return y + 11;
    case "notice":
      pen.box("tint", x, y, w, 8, 2.4);
      pen.word("strong", first.text, x + 4, y + 3, w - 8, 1.8);
      return y + 8;
    case "button":
      pen.box("card", x, y, w, 7.6, 2.4);
      pen.word("strong", first.label, x + w * 0.3, y + 2.9, w * 0.4, 1.8);
      return y + 7.6;
    case "calendar": {
      const h = Math.min(46, room);
      pen.box("card", x, y, w * 0.7, h, 2.4);
      for (let i = 1; i < 32; i++) {
        const on = i === first.active;
        const cx = x + (w * 0.7 * (((i + 1) % 7) + 0.7)) / 7.4;
        const cy = y + 6 + 8.4 * Math.floor((i + 1) / 7);
        if (cy < y + h - 3)
          pen.dot(on ? "accent" : first.marked?.includes(i) ? "strong" : "soft", cx, cy, on ? 2.8 : 1.3);
      }
      return y + h;
    }
    case "chat": {
      let at = y;
      for (const { from } of first.lines) {
        if (at + 8 > PAGE.foot) break;
        const [mine, width] = [from === "me", w * (from === "me" ? 0.4 : 0.52)];
        const left = mine ? x + w - width : x;
        pen.box(mine ? "accent" : "card", left, at, width, 8, 2.8);
        pen.line(mine ? "over" : "soft", left + 4, at + 3.2, width * 0.6, 1.7);
        at += 10.4;
      }
      return at;
    }
    default:
      return y;
  }
}
