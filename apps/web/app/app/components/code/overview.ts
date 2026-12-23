import { syntaxTree } from "@codemirror/language";
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { highlightTree } from "@lezer/highlight";
import { INK, INK_TOKEN } from "./ink";

/** Pixels of one line and of one character. */
const ROW = 3;
const COLUMN = 1.05;
const INSET = 8;
const LEFT = 14;
/** At most this often, while a file is being written. */
const PAUSE = 180;
/** The canvas grows in steps of this many lines, so a growing file is not drawn again from the top. */
const STEP = 160;
/** Lines above the end whose colours may still change while text is added. */
const LOOSE = 12;

/**
 * The whole file as a narrow picture beside the code: where the writing is, and a way to get to a place.
 * One small canvas; the stylesheet leaves it out where the code needs the room.
 */
class Overview {
  private readonly canvas = document.createElement("canvas");
  private readonly here = document.createElement("div");
  private readonly root = document.createElement("div");
  private colours: Record<string, string> | null = null;
  private timer = 0;
  private drawn = 0;
  /** The first line that has to be drawn again (1: all of it). */
  private from = 1;
  private lines = 0;
  /** Kept from the observer: asking the page for it while text goes in makes it lay itself out again. */
  private width = 0;
  private readonly size = new ResizeObserver(([entry]) => {
    const width = entry?.contentRect.width ?? 0;
    if (width === this.width) return;
    this.width = width;
    this.from = 1;
    this.later();
  });

  constructor(private readonly view: EditorView) {
    this.root.className = "code-overview";
    this.root.ariaHidden = "true";
    this.here.className = "code-overview-here";
    this.root.append(this.canvas, this.here);
    view.dom.append(this.root);
    this.root.addEventListener("pointerdown", this.press);
    view.scrollDOM.addEventListener("scroll", this.move, { passive: true });
    this.size.observe(this.root);
  }

  update(u: ViewUpdate) {
    const parsed = syntaxTree(u.startState) !== syntaxTree(u.state);
    if (!u.docChanged && !u.geometryChanged && !parsed) return;
    let first = u.docChanged ? u.state.doc.lines : 1;
    u.changes.iterChangedRanges((_a, _b, from) => {
      first = Math.min(first, u.state.doc.lineAt(from).number);
    });
    this.from = Math.min(this.from, Math.max(1, first - LOOSE));
    this.later();
  }

  destroy() {
    window.clearTimeout(this.timer);
    this.size.disconnect();
    this.view.scrollDOM.removeEventListener("scroll", this.move);
    this.root.remove();
  }

  private later() {
    if (this.timer || !this.width) return;
    const wait = Math.max(0, PAUSE - (performance.now() - this.drawn));
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      this.drawn = performance.now();
      this.draw();
      this.move();
    }, wait);
  }

  /** How far the picture itself is scrolled, when the file is longer than the panel is high. */
  private offset(): number {
    const { scrollTop, scrollHeight, clientHeight } = this.view.scrollDOM;
    const spare = this.view.state.doc.lines * ROW + 2 * INSET - this.root.clientHeight;
    const room = scrollHeight - clientHeight;
    return spare > 0 && room > 0 ? (scrollTop / room) * spare : 0;
  }

  private readonly move = () => {
    if (!this.width) return;
    const shift = this.offset();
    this.canvas.style.transform = `translateY(${-shift}px)`;
    const { scrollTop, clientHeight } = this.view.scrollDOM;
    const scale = ROW / this.view.defaultLineHeight;
    this.here.style.transform = `translateY(${INSET + scrollTop * scale - shift}px)`;
    this.here.style.height = `${clientHeight * scale}px`;
  };

  private readonly press = (down: PointerEvent) => {
    if (down.button !== 0) return;
    down.preventDefault();
    this.root.setPointerCapture(down.pointerId);
    const go = (e: PointerEvent) => {
      const y = e.clientY - this.root.getBoundingClientRect().top + this.offset() - INSET;
      const { doc } = this.view.state;
      const line = doc.line(Math.max(1, Math.min(doc.lines, Math.round(y / ROW))));
      this.view.dispatch({ effects: EditorView.scrollIntoView(line.from, { y: "center" }) });
    };
    const end = () => {
      this.root.removeEventListener("pointermove", go);
      this.root.removeEventListener("pointerup", end);
      this.root.removeEventListener("pointercancel", end);
    };
    this.root.addEventListener("pointermove", go);
    this.root.addEventListener("pointerup", end);
    this.root.addEventListener("pointercancel", end);
    go(down);
  };

  private draw() {
    const { width } = this;
    const { doc } = this.view.state;
    const c = this.canvas.getContext("2d");
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const lines = Math.ceil(doc.lines / STEP) * STEP;
    if (lines !== this.lines || this.canvas.width !== Math.round(width * dpr)) {
      this.lines = lines;
      this.from = 1;
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round((lines * ROW + 2 * INSET) * dpr);
      this.canvas.style.height = `${lines * ROW + 2 * INSET}px`;
    }
    const first = doc.line(Math.min(this.from, doc.lines));
    this.from = doc.lines;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, INSET + (first.number - 1) * ROW, width, this.canvas.height);
    this.colours ??= this.read();
    const { colours } = this;
    const bar = (from: number, to: number) => {
      const line = doc.lineAt(from);
      const x = LEFT + (from - line.from) * COLUMN;
      if (x < width)
        c.fillRect(x, INSET + (line.number - 1) * ROW, (Math.min(to, line.to) - from) * COLUMN, ROW - 1);
    };
    c.fillStyle = colours.text ?? "";
    c.globalAlpha = 0.42;
    for (let n = first.number; n <= doc.lines; n++) {
      const { from, text } = doc.line(n);
      for (const word of text.matchAll(/\S+/g)) bar(from + word.index, from + word.index + word[0].length);
    }
    c.globalAlpha = 0.85;
    const paint = (from: number, to: number, names: string) => {
      const colour = colours[names.split(" ")[0] ?? ""];
      if (!colour) return;
      c.fillStyle = colour;
      bar(from, to);
    };
    highlightTree(syntaxTree(this.view.state), INK, paint, first.from, doc.length);
  }

  private read(): Record<string, string> {
    const style = getComputedStyle(this.view.dom);
    const out: Record<string, string> = { text: style.getPropertyValue("--code-ink") };
    for (const [name, token] of Object.entries(INK_TOKEN)) out[name] = style.getPropertyValue(token);
    return out;
  }
}

export const overview = ViewPlugin.fromClass(Overview);
