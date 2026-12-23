import { syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, RangeSet, StateEffect, StateField } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  GutterMarker,
  gutterLineClass,
  lineNumbers,
  WidgetType,
} from "@codemirror/view";
import { type Smoother, smoother } from "~/session/smooth";
import type { CodeLanguage } from "~/session/types";
import { guides } from "./guides";
import { INK } from "./ink";
import { loadLanguage } from "./language";
import { overview } from "./overview";

export interface CodeFile {
  path: string;
  language: CodeLanguage;
  text: string;
  /** More text is coming. */
  writing: boolean;
}

export interface CodeEditor {
  show(file: CodeFile, still: boolean): void;
  /** Back to where the writing is. */
  follow(): void;
  destroy(): void;
}

// ---- the place where the writing is ----------------------------------------------------------------

const setWriting = StateEffect.define<boolean>();

class Caret extends WidgetType {
  eq() {
    return true;
  }
  toDOM() {
    const el = document.createElement("span");
    el.className = "code-caret";
    el.ariaHidden = "true";
    return el;
  }
}
const CARET = Decoration.widget({ widget: new Caret(), side: 1 });
const LINE = Decoration.line({ class: "is-writing" });
class CurrentNumber extends GutterMarker {
  override elementClass = "is-writing";
}
const NUMBER = new CurrentNumber();

const writing = StateField.define<boolean>({
  create: () => false,
  update: (on, tr) => tr.effects.reduce((now, e) => (e.is(setWriting) ? e.value : now), on),
  provide: (field) => [
    EditorView.decorations.compute([field, "doc"], (s) => {
      if (!s.field(field)) return Decoration.none;
      const end = s.doc.length;
      return Decoration.set([LINE.range(s.doc.lineAt(end).from), CARET.range(end)]);
    }),
    gutterLineClass.compute([field, "doc"], (s) =>
      s.field(field) ? RangeSet.of(NUMBER.range(s.doc.lineAt(s.doc.length).from)) : RangeSet.empty,
    ),
  ],
});

// ---- the editor ------------------------------------------------------------------------------------

/** Closer to the end than this counts as watching the writing (about two lines). */
const NEAR = 44;
/** How quickly the page follows the writing: about a third of a second to arrive. */
const GLIDE = 110;
/** New text goes in at most this often; the page still glides on every frame. */
const BEAT = 30;
const KEPT = 40;
/** From this width there is room for the overview beside the code. */
const ROOMY = 620;

const clean = (text: string) => (text.includes("\r") ? text.replace(/\r\n?/g, "\n") : text);

/**
 * One editor for all files, read only. It draws only the lines in view, writes text that arrives in
 * lumps evenly, and keeps the end in view while a file is being written, until the person scrolls away.
 */
export function codeEditor(parent: HTMLElement, onFollow: (following: boolean) => void): CodeEditor {
  const language = new Compartment();
  const view = new EditorView({ parent });
  const scroller = view.scrollDOM;
  const kept = new Map<string, { state: EditorState; scroll: StateEffect<unknown> }>();
  let file: CodeFile | null = null;
  let still = false;
  let shown = "";
  let smooth: Smoother | null = null;

  // ---- how much room there is, and the ring of the keyboard ----
  // Marks for the stylesheet, on the parent: the editor writes the classes of its own element itself.
  const room = new ResizeObserver(([entry]) => {
    const { width = 0, height = 0 } = entry?.contentRect ?? {};
    parent.toggleAttribute("data-roomy", width >= ROOMY);
    parent.style.setProperty("--high", `${Math.round(height)}px`);
  });
  room.observe(parent);
  const ring = () => parent.toggleAttribute("data-ringed", view.contentDOM.matches(":focus-visible"));
  view.contentDOM.addEventListener("focus", ring);
  view.contentDOM.addEventListener("blur", ring);

  // ---- following the writing ----
  let following = true;
  let top = 0;
  let frame = 0;
  let last = 0;
  const end = () => Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  const setFollowing = (on: boolean) => {
    if (on === following) return;
    following = on;
    onFollow(on);
  };
  const glide = (now: number) => {
    frame = 0;
    if (!following || !file?.writing) return;
    const to = end();
    top += still ? to - top : (to - top) * (1 - Math.exp(-Math.min(64, now - last) / GLIDE));
    last = now;
    if (Math.abs(to - top) < 0.6) top = to;
    scroller.scrollTop = top;
    if (top !== to) frame = requestAnimationFrame(glide);
  };
  const chase = () => {
    if (frame || !following || !file?.writing) return;
    last = performance.now() - 16;
    frame = requestAnimationFrame(glide);
  };
  // Any sign that the person wants to read stops it at once; arriving at the end again starts it.
  let touching = false;
  const leave = () => {
    if (file?.writing && end() > 0) setFollowing(false);
  };
  const listen = {
    scroll: () => {
      if (Math.abs(scroller.scrollTop - top) < 2) return; // that was us
      top = scroller.scrollTop;
      if (file?.writing && !touching) setFollowing(end() - top < NEAR);
    },
    wheel: (e: Event) => {
      if ((e as WheelEvent).deltaY < 0) leave();
    },
    keydown: (e: Event) => {
      if (["ArrowUp", "PageUp", "Home"].includes((e as KeyboardEvent).key)) leave();
    },
    touchmove: () => {
      touching = true;
      leave();
    },
    touchend: () => {
      touching = false;
    },
  };
  for (const [name, run] of Object.entries(listen)) scroller.addEventListener(name, run, { passive: true });

  // ---- the text ----
  let beat = 0;
  const write = (text: string) => {
    const now = performance.now();
    if (now - beat < BEAT && text !== file?.text) return; // the next frame brings it, and more
    beat = now;
    const grows = text.startsWith(shown);
    view.dispatch({
      changes: grows
        ? { from: view.state.doc.length, insert: text.slice(shown.length) }
        : { from: 0, to: view.state.doc.length, insert: text },
      effects: file?.writing || text.length < (file?.text.length ?? 0) ? [] : setWriting.of(false),
    });
    shown = text;
    chase();
  };

  const stateOf = (f: CodeFile) =>
    EditorState.create({
      doc: f.text,
      extensions: [
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.contentAttributes.of({ "aria-label": f.path, "aria-readonly": "true", tabindex: "0" }),
        f.language === "md" || f.language === "text" ? EditorView.lineWrapping : [],
        lineNumbers(),
        syntaxHighlighting(INK),
        language.of([]),
        writing.init(() => f.writing),
        guides,
        overview,
      ],
    });

  const open = (next: CodeFile) => {
    if (file) {
      kept.delete(file.path);
      kept.set(file.path, { state: view.state, scroll: view.scrollSnapshot() });
      const oldest = kept.keys().next().value;
      if (kept.size > KEPT && oldest !== undefined) kept.delete(oldest);
    }
    smooth?.stop();
    smooth = smoother(write, { still });
    file = next;
    shown = next.text;
    smooth.push(next.text);
    smooth.flush();

    const old = next.writing ? undefined : kept.get(next.path);
    const same = old && old.state.doc.toString() === next.text ? old : null;
    view.setState(same?.state ?? stateOf(next));
    if (same) view.dispatch({ effects: [same.scroll, setWriting.of(false)] });
    void loadLanguage(next.language).then((colours) => {
      if (file?.path === next.path) view.dispatch({ effects: language.reconfigure(colours) });
    });

    following = true;
    onFollow(true);
    view.requestMeasure({
      read: () => (next.writing ? end() : scroller.scrollTop),
      write: (to) => {
        top = to;
        scroller.scrollTop = to;
      },
    });
    if (!still)
      view.contentDOM.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
  };

  return {
    show(next, prefersStill) {
      still = prefersStill;
      const f = { ...next, text: clean(next.text) };
      if (f.path !== file?.path) return open(f);
      const started = f.writing && !file.writing;
      file = f;
      if (started) view.dispatch({ effects: setWriting.of(true) });
      if (f.text === shown) {
        if (!f.writing) view.dispatch({ effects: setWriting.of(false) });
      } else smooth?.push(f.text);
      if (!f.writing) setFollowing(true);
    },
    follow() {
      top = scroller.scrollTop;
      setFollowing(true);
      chase();
    },
    destroy() {
      cancelAnimationFrame(frame);
      smooth?.stop();
      room.disconnect();
      for (const [name, run] of Object.entries(listen)) scroller.removeEventListener(name, run);
      view.destroy();
    },
  };
}
