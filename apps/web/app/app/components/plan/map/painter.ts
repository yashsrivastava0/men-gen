import { type Box, type MapLayout, type PlacedApp, type PlacedArea, type Size, TWO_LINES } from "./layout";
import type { View } from "./view";

/** From these widths of a phone on, in pixels on the page, there is room for names and for more words. */
const FROM: Record<string, number> = { phone: 58, web: 46 };
const WORDS_FROM = 168;
/** Names are wrapped for the zoom the map was drawn at. This much further away they would run together. */
const TOO_FAR = 1.3;

/** The name of an area never comes closer to the window's edge, or to the head of the sheet at its top. */
const EDGE = { side: 12, top: -4, bottom: 12 };

/** The name of an area or an app, written over the map. */
interface Mark<T extends Box> {
  el: HTMLElement;
  box: T;
  /** Its size as it was drawn last, and the width it may take. */
  w: number;
  h: number;
  room: number;
}

/** A layer that moves with the world while its parts keep their size: the names, the numbers. */
interface Group {
  el: HTMLElement;
  parts: { el: HTMLElement; x: number; y: number; hidden: boolean }[];
}

const px = (n: number) => `${Math.round(n * 100) / 100}px`;
const to = (x: number, y: number) => `translate3d(${px(x)},${px(y)},0)`;

/** At its place; past the window's edge it waits there, but never leaves what it belongs to. */
const stick = (place: number, edge: number, last: number) =>
  Math.min(Math.max(place, edge), Math.max(place, last));

const flag = (el: HTMLElement, name: string, on: boolean) => {
  if (on !== (el.dataset[name] === "")) {
    if (on) el.dataset[name] = "";
    else delete el.dataset[name];
  }
};

/**
 * Names of areas: 13 pixels when a phone is 40 wide, more with larger screens, and half as fast as the map
 * when somebody goes nearer than the whole of it. The strip over the screens grows with the map; a name
 * that stayed small would hang at the foot of an empty one.
 */
const textSize = (phone: number, zoom: number) =>
  Math.min(26, edgeSize(phone) * Math.sqrt(Math.max(1, zoom)));

/** The size of a name that waits at the edge, over the screens: no larger than it has to be. */
const edgeSize = (phone: number) => Math.min(18, Math.max(13, 13 + 2.4 * Math.log2(phone / 40)));
/** So far past the edge, in pixels, it has shrunk to that. */
const SHRINKS = 40;

/**
 * Writes a view into the page. The world (land and screens) is one layer: while the map moves, the browser
 * only moves and stretches the picture it has of it, and when the map rests it is drawn again, sharp. Names
 * lie over it at their own size, so they can be read at every zoom: the names of screens move with the
 * world, the names of areas and apps stay at the window's edge while something of them is in sight.
 */
export class Painter {
  private root: HTMLElement | null = null;
  private world: HTMLElement | null = null;
  private window: Size = { w: 0, h: 0 };
  /** How much of the window's top the head of the sheet covers. */
  private top = 0;
  private groups: Group[] = [];
  private areas: Mark<PlacedArea>[] = [];
  private apps: Mark<PlacedApp>[] = [];
  private pointed: Box | null = null;
  /** A phone's width in map units, and the room beside the screens of a field and under each of them. */
  private screen = 1;
  private pad = 0;
  private under = 0;
  private view: View = { x: 0, y: 0, z: 0 };
  /** The zoom and the text size everything was drawn with last; 0 when it has to be drawn. */
  private drawn = 0;
  private text = 0;
  private inside = false;
  private numbered = false;

  /** Finds everything it moves; again after every change of the plan, the layout or the journey. */
  bind(root: HTMLElement, layout: MapLayout, window: Size, top: number): void {
    const all = (attribute: string) => [...root.querySelectorAll<HTMLElement>(`[${attribute}]`)];
    this.root = root;
    this.world = root.querySelector<HTMLElement>("[data-world]");
    this.window = window;
    this.top = top;
    this.screen = layout.screen;
    this.pad = layout.pad;
    this.under = layout.name;
    this.view = { ...this.view, z: 0 };
    this.drawn = 0;
    const screens = new Map(layout.screens.map((s) => [s.id, s]));
    this.groups = all("data-names").map((group) => ({
      el: group,
      parts: [...group.querySelectorAll<HTMLElement>("[data-at]")].flatMap((el) => {
        const box = screens.get(el.dataset.at ?? "");
        // a name hangs under its screen, the number of a step sits on its upper edge
        const y = box && (el.dataset.edge === "top" ? box.y : box.y + box.h);
        return box && y !== undefined ? [{ el, x: box.x + box.w / 2, y, hidden: el.hidden === true }] : [];
      }),
    }));
    this.numbered = this.groups.some((g) => g.el.dataset.names === "stops");
    const marks = <T extends Box & { id: string }>(attribute: string, boxes: readonly T[]) => {
      const els = new Map(all(attribute).map((el) => [el.getAttribute(attribute), el]));
      return boxes.flatMap((box): Mark<T>[] => {
        const el = els.get(box.id);
        return el ? [{ el, box, w: 0, h: 0, room: 0 }] : [];
      });
    };
    this.areas = marks("data-area", layout.areas);
    this.apps = marks("data-app", layout.apps);
  }

  /** The screen that is lifted, with its name in a chip under it; without one both fade where they are. */
  point(box: Box | undefined): void {
    if (!box) return;
    this.pointed = box;
    this.hang();
  }

  /** The camera is inside a screen, or out again. In there the map is a blurred place: not drawn again. */
  enter(inside: boolean): void {
    this.inside = inside;
    if (this.root) flag(this.root, "entered", inside);
  }

  /** The first moment of a move. */
  start(): void {
    this.root?.setAttribute("data-moving", "");
  }

  paint(view: View): void {
    const zoomed = view.z !== this.view.z;
    this.view = view;
    if (!this.world) return;
    if (!this.drawn) this.draw();
    if (zoomed) this.level();
    const { x, y, z } = view;
    this.world.style.transform = `${to(x, y)} scale(${z / this.drawn})`;
    for (const group of this.groups) this.move(group, zoomed);
    const { pad, above } = this.air();
    const grown = textSize(this.phone, z) / this.text;
    const small = edgeSize(this.phone) / this.text;
    for (const mark of this.areas) {
      const { el, box, w, h } = mark;
      const left = x + box.x * z + pad;
      const room = this.roomIn(box);
      // a new width is a new layout of the words: not while they still fit
      if (room / grown < mark.room * 0.8) this.widen(mark, room / grown);
      const foot = y + (box.y + box.head) * z - above;
      const edge = this.top + EDGE.top;
      const past = Math.min(1, Math.max(0, (edge + h * grown - foot) / SHRINKS));
      const size = grown + (small - grown) * past;
      const at = {
        x: stick(left, EDGE.side, left + room - Math.min(w * size, room)),
        y: stick(foot, edge + h * size, y + (box.y + box.h) * z - EDGE.bottom),
      };
      // hung from its foot: words that wrap into two lines on the way grow upwards
      el.style.transform = `${to(at.x, at.y)} scale(${size}) translateY(-100%)`;
      flag(el, "stuck", at.y > foot + 1);
    }
    for (const { el, box, w, h } of this.apps) {
      // on its own strip it waits at the side as well, so that the land in sight always has its name
      const left = x + box.x * z + Math.max(8, pad);
      const strip = (box.rows[0]?.w ?? box.w) * z;
      const at = stick(left, EDGE.side, x + box.x * z + strip - w * grown - EDGE.side);
      el.style.transform = `${to(at, y + (box.y + box.head) * z - h * grown)} scale(${grown})`;
    }
  }

  /** The map lies still: everything is drawn at the size it has now, with the names wrapped for it. */
  rest(view: View): void {
    if (!this.root) return;
    this.view = view;
    if (!this.inside) {
      this.draw();
      this.view = { ...view, z: 0 };
    }
    this.paint(view);
    this.root.removeAttribute("data-moving");
    this.hang();
  }

  /** How wide a phone is on the page now. */
  private get phone(): number {
    return this.screen * this.view.z;
  }

  /** The room beside and under the name of an area, on the page. The numbers of a journey need more. */
  private air(): { pad: number; above: number } {
    const above = Math.min(9, 3 + this.phone * 0.05) + (this.numbered ? 14 : 0);
    return { pad: this.pad * this.view.z, above };
  }

  private roomIn(box: PlacedArea): number {
    const { pad } = this.air();
    // up to the edge of its area: the next name keeps its own distance from there
    return Math.max(40, box.w * this.view.z - pad - Math.min(pad, 5));
  }

  /** The one expensive step: the world and all words, at this zoom. */
  private draw(): void {
    const { world, phone } = this;
    const { z } = this.view;
    if (!world) return;
    this.drawn = z;
    const sheet = world.querySelector<HTMLElement>("[data-sheet]");
    if (sheet) sheet.style.transform = `scale(${z})`;
    // lines keep their width at every zoom, and so does the ring around the screen with the focus
    for (const el of world.querySelectorAll<HTMLElement>("[data-lines],:focus"))
      el.style.setProperty("--z", String(z));
    for (const { el } of this.groups) {
      const page = el.dataset.names === "web";
      const near = phone >= WORDS_FROM * (page ? 0.72 : 1);
      el.style.setProperty("--name-w", px(Math.max(56, phone * (page ? 2 : 1.12))));
      el.style.setProperty("--lines", near || this.under * z < TWO_LINES ? "1" : "2");
      flag(el, "near", near);
    }
    this.text = textSize(phone, z);
    for (const { el } of this.apps) el.style.fontSize = px(this.text + 2);
    for (const mark of this.areas) {
      mark.el.style.fontSize = px(this.text);
      this.widen(mark, this.roomIn(mark.box));
    }
    // measured together, after everything is written
    for (const mark of [...this.areas, ...this.apps]) {
      mark.w = mark.el.offsetWidth;
      mark.h = mark.el.offsetHeight;
    }
  }

  private widen(mark: Mark<PlacedArea>, room: number): void {
    mark.room = room;
    mark.el.style.maxWidth = px(room);
  }

  /** Both are not seen while the map moves, so they do not move with it. */
  private hang(): void {
    const { root, pointed: b, view } = this;
    const lift = root?.querySelector<HTMLElement>("[data-lift]");
    const chip = root?.querySelector<HTMLElement>("[data-hint]");
    if (!chip || !lift || !b) return;
    const [x, y, w] = [view.x + b.x * view.z, view.y + b.y * view.z, b.w * view.z];
    lift.style.width = px(w);
    lift.style.transform = to(x, y);
    chip.style.transform = `${to(x + w / 2, y + b.h * view.z + 6)} translateX(-50%)`;
  }

  /** Its parts have to be put in place one by one when the zoom changes, so only those in sight are. */
  private move(group: Group, zoomed: boolean): void {
    const { view, window } = this;
    group.el.style.transform = to(view.x, view.y);
    if (group.el.dataset.shown !== "") return;
    const wide = this.phone * 2;
    for (const part of group.parts) {
      const [x, y] = [part.x * view.z, part.y * view.z];
      const hidden =
        view.x + x < -wide || view.x + x > window.w + wide || view.y + y < -20 || view.y + y > window.h + 20;
      if (hidden !== part.hidden) {
        part.hidden = hidden;
        part.el.hidden = hidden;
      } else if (!zoomed) continue;
      if (!hidden) part.el.style.transform = `translate(${px(x)},${px(y)})`;
    }
  }

  /** Names appear when there is room for them, with a little slack so that they do not flicker. */
  private level(): void {
    let named = true;
    const apart = this.drawn / this.view.z < TOO_FAR;
    for (const { el } of this.groups) {
      const from = FROM[el.dataset.names ?? ""] ?? 0;
      const shown = apart && this.phone >= from * (el.dataset.shown === "" ? 0.94 : 1);
      flag(el, "shown", shown);
      named &&= shown;
    }
    if (this.root) flag(this.root, "named", named);
  }
}
