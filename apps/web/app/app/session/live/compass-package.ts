import type { LookPartId, Mark, PackageLine, PackageLook, PackageView, SizeId } from "../types";
import { plain } from "./compass-words";
import { type Json, number, object, rows, text } from "./json";
import { choiceOf, layoutOf, paletteOf, sketchOf, styleOf } from "./looks";

/**
 * The approval page of the complete package as Compass sends it (`/package`, views/package_models.py) as ours.
 * Null: there is no package, which is every older conversation; the page then shows the Brief as before.
 * A pure function; tests/unit/live-compass-package.test.ts.
 */

const MARKS: readonly Mark[] = ["said", "usual", "guess", "open"];
const markOf = (x: unknown): Mark => MARKS.find((m) => m === x) ?? "guess";
const SIZE_NAMES: readonly SizeId[] = ["small", "medium", "large"];
const PARTS: readonly LookPartId[] = ["style", "colours", "main_screen", "liked_app"];
const KINDS = ["refused", "later", "not_picked", "not_possible"] as const;

const given = (name: string, value: string) => (value ? { [name]: value } : {});

function lineOf(x: Json): PackageLine[] {
  if (!text(x.text)) return [];
  const action = (["change_line", "assumed", "answer_open"] as const).find((a) => a === x.action);
  return [
    {
      text: plain(x.text),
      mark: markOf(x.mark),
      ...given("label", plain(x.label)),
      ...given("reason", plain(x.reason)),
      ...given("target", text(x.target)),
      ...(action && text(x.target) ? { action } : {}),
      ...given("removeLabel", plain(x.remove_label)),
    },
  ];
}

function lookOf(x: Json): PackageLook {
  const style = styleOf(x.style);
  const palette = paletteOf(x.palette);
  const layout = layoutOf(x.layout);
  const sketch = sketchOf(x.sketch);
  return {
    choices: rows(x.choices).flatMap((c) => {
      const target = PARTS.find((p) => p === c.target);
      return target
        ? [
            {
              target,
              label: plain(c.label),
              ...given("ownWords", text(c.own_words)),
              strength: c.strength === "rule" ? ("rule" as const) : ("wish" as const),
              mark: markOf(c.mark),
            },
          ]
        : [];
    }),
    ...(style ? { style } : {}),
    ...(palette ? { palette } : {}),
    ...(layout ? { layout } : {}),
    ...(sketch ? { sketch } : {}),
  };
}

export function packageView(x: unknown): PackageView | null {
  const o = object(x);
  if (o.ready !== true) return null;
  return {
    version: number(o.version) ?? 0,
    briefHash: text(o.brief_hash),
    language: text(o.language) || "en",
    title: plain(o.title),
    ...given("basicNote", plain(o.basic_note)),
    ...given("pretendNote", plain(o.pretend_note)),
    ...given("redoLabel", plain(o.redo_label)),
    summary: rows(o.summary).flatMap(lineOf),
    pleaseCheck: rows(o.please_check).flatMap((c) =>
      text(c.target) && text(c.question)
        ? [
            {
              target: text(c.target),
              question: plain(c.question),
              ...given("why", plain(c.why)),
              answers: rows(c.answers).flatMap((a) =>
                text(a.id) && text(a.text) ? [{ id: text(a.id), text: plain(a.text) }] : [],
              ),
              ...given("proposal", text(c.proposal)),
              ...given("answer", text(c.answer)),
              ...given("ownWords", text(c.own_words)),
            },
          ]
        : [],
    ),
    groups: rows(o.groups).map((g) => ({
      name: plain(g.name),
      features: rows(g.features).flatMap((f) =>
        text(f.target) && text(f.name)
          ? [
              {
                target: text(f.target),
                name: plain(f.name),
                ...given("sentence", plain(f.sentence)),
                mark: markOf(f.mark),
                choice: choiceOf(f.choice) ?? "first",
                screens: number(f.screens) ?? 0,
              },
            ]
          : [],
      ),
    })),
    leftOut: rows(o.left_out).flatMap((n) =>
      text(n.what)
        ? [
            {
              target: text(n.target),
              what: plain(n.what),
              kind: KINDS.find((k) => k === n.kind) ?? "not_picked",
              ...given("why", plain(n.why)),
              ...given("instead", plain(n.instead)),
            },
          ]
        : [],
    ),
    assumed: rows(o.assumed).flatMap(lineOf),
    youTellUs: rows(o.you_tell_us).flatMap(lineOf),
    unsettled: (Array.isArray(o.unsettled) ? o.unsettled : []).map(plain).filter(Boolean),
    look: lookOf(object(o.look)),
    screens: number(o.screens) ?? 0,
    features: number(o.features) ?? 0,
    size: SIZE_NAMES.find((s) => s === o.size) ?? "small",
    sizeFrom: o.size_from === "user" ? "user" : "features",
  };
}
