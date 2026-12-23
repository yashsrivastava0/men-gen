import { RangeSetBuilder, type Text } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";

/** How far a line is indented, or -1 when it is empty. A tab counts as two. */
export function indentOf(line: string): number {
  let n = 0;
  for (const c of line) {
    if (c === " ") n += 1;
    else if (c === "\t") n += 2;
    else return n;
  }
  return -1;
}

const FAR = 12;

/** The guides of a line: an empty one continues those that go on both above and below it. */
export function guideDepth(doc: Text, at: number): number {
  const own = indentOf(doc.line(at).text);
  if (own >= 0) return own;
  const next = (step: 1 | -1) => {
    for (let n = at + step, i = 0; n >= 1 && n <= doc.lines && i < FAR; n += step, i++) {
      const depth = indentOf(doc.line(n).text);
      if (depth >= 0) return depth;
    }
    return 0;
  };
  return Math.min(next(-1), next(1));
}

const known = new Map<number, Decoration>();
function mark(depth: number): Decoration {
  const old = known.get(depth);
  if (old) return old;
  const made = Decoration.line({ attributes: { style: `--in: ${depth}` } });
  known.set(depth, made);
  return made;
}

function draw(view: EditorView): DecorationSet {
  const set = new RangeSetBuilder<Decoration>();
  const { doc } = view.state;
  for (const { from, to } of view.visibleRanges) {
    for (let at = from; at <= to; ) {
      const line = doc.lineAt(at);
      const depth = guideDepth(doc, line.number);
      if (depth > 0) set.add(line.from, line.from, mark(depth));
      at = line.to + 1;
    }
  }
  return set.finish();
}

/** Fine vertical lines that show what belongs together, drawn by the stylesheet from one number per line. */
export const guides = ViewPlugin.fromClass(
  class {
    marks: DecorationSet;
    constructor(view: EditorView) {
      this.marks = draw(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.viewportChanged) this.marks = draw(u.view);
    }
  },
  { decorations: (p) => p.marks },
);
