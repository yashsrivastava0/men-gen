/**
 * Compass's approval page of the package (`/package`, views/package_models.py) in our names. A pure function;
 * tests/unit/live-compass-package.test.ts. Every text stays text: it is never read as markup.
 */
import type { Mark, PackagePage, PageLeftOut, PageLook, SizeBand } from "../package";
import { drawnOf, paletteOf, sketchOf } from "./compass-look";
import { plain } from "./compass-words";
import { type Json, number, object, rows, text, texts } from "./json";

const MARKS: readonly Mark[] = ["said", "usual", "guess", "open"];
const KINDS: readonly PageLeftOut["kind"][] = ["refused", "later", "offered", "not_possible"];
const BANDS: readonly SizeBand[] = ["small", "medium", "large"];
const one = <T extends string>(x: unknown, of: readonly T[], or: T): T =>
  of.includes(x as T) ? (x as T) : or;

const bare = (line: string) =>
  line
    .toLowerCase()
    .replace(/[\s.!?]+$/, "")
    .trim();
/** The app in two lines, and never the same sentence twice. */
const once = (lines: string[]): string[] =>
  lines.filter((line, i) => bare(line) !== "" && lines.findIndex((x) => bare(x) === bare(line)) === i);

function lookOf(x: unknown): PageLook | null {
  if (!x) return null;
  const o: Json = object(x);
  const sketch = sketchOf(o.sketch);
  return {
    style: plain(o.style),
    colours: plain(o.colours),
    coloursAreARule: o.colours_are_a_rule === true,
    mainScreen: plain(o.main_screen),
    likedApp: plain(o.liked_app),
    palette: paletteOf(o.palette),
    drawing: drawnOf({
      colours: o.palette,
      round: o.round,
      density: o.density,
      dark: o.dark,
      layout: o.layout,
    }),
    sketch,
  };
}

/** Null: this is not a package page. */
export function packagePage(x: unknown): PackagePage | null {
  const o = object(x);
  const version = number(o.version);
  if (version === null || !Array.isArray(o.groups)) return null;
  const size = object(o.size);
  return {
    version,
    hash: text(o.brief_hash),
    language: text(o.language) || "en",
    title: plain(o.title),
    lines: once(texts(o.lines).map(plain)),
    pleaseCheck: rows(o.please_check).map((c) => ({
      id: text(c.id),
      question: plain(c.question),
      options: rows(c.options).map((p) => ({ text: plain(p.text), changes: plain(p.changes) })),
      safe: plain(c.safe),
      answer: plain(c.answer),
    })),
    groups: rows(o.groups)
      .map((g) => ({
        id: text(g.id),
        title: plain(g.title),
        features: rows(g.features).map((f) => ({
          id: text(f.id),
          name: plain(f.name),
          sentence: plain(f.sentence),
          mark: one(f.mark, MARKS, "usual"),
        })),
      }))
      .filter((g) => g.features.length > 0),
    leftOut: rows(o.left_out).map((n) => ({
      id: text(n.id),
      what: plain(n.what),
      kind: one(n.kind, KINDS, "later"),
      quote: plain(n.quote),
      instead: plain(n.instead),
    })),
    // figures first; otherwise the order Compass gave
    assumed: rows(o.assumed)
      .map((a) => ({
        target: text(a.target),
        line: text(a.line),
        text: plain(a.text),
        about: plain(a.about),
        figure: a.figure === true,
        reason: plain(a.reason),
      }))
      .sort((a, b) => Number(b.figure) - Number(a.figure)),
    look: lookOf(o.look),
    size: {
      band: one(size.band, BANDS, "small"),
      features: number(size.features) ?? 0,
      screens: number(size.screens) ?? 0,
      setByUser: size.set_by_user === true,
    },
    approvable: o.approvable !== false,
    blockers: texts(o.blockers).map(plain),
  };
}
