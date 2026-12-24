import type { IconKey, PreviewBlock, PreviewModel, PreviewScreen } from "~/components/phone/types";
import type { ScreenPart, ScreenPattern } from "~/session/types";

/**
 * A drawing of a screen that only exists in words. The Brief and the plan give every screen a name, a
 * purpose and one of Compass's 17 patterns; the pattern decides what the screen is made of, and its own
 * words go where words belong. Where we have none, the drawing shows a soft bar: a sketch never invents
 * a name, a price or a number.
 */
export interface SketchInput {
  id: string;
  name: string;
  /** Without one the drawing only has the screen's own words and soft bars. */
  pattern?: ScreenPattern;
  parts?: readonly Pick<ScreenPart, "name">[];
  actions?: readonly string[];
}

/** The tab bar of the app the screen belongs to, and which tab it is. */
export interface SketchTabs {
  items: { label: string; icon: IconKey }[];
  active: number;
}

/** A small number from a word, so two lists on the map do not look alike and never change. */
function seed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const shorten = (text: string, most: number) => {
  const clean = text.trim().replace(/[.:]+$/, "");
  if (clean.length <= most) return clean;
  const cut = clean.slice(0, most + 1);
  const at = cut.lastIndexOf(" ");
  return `${cut.slice(0, at > 6 ? at : most).replace(/[,;]$/, "")}…`;
};

export function sketchScreen(screen: SketchInput, tabs?: SketchTabs): PreviewScreen {
  const n = seed(screen.id + screen.name);
  const parts = (screen.parts ?? []).map((p) => shorten(p.name, 26));
  const actions = (screen.actions ?? []).map((a) => shorten(a, 22));
  const part = (i: number) => parts[i] ?? "";
  const action = (i: number) => actions[i] ?? "";
  const title = shorten(screen.name, 24);

  const bar: PreviewBlock = { kind: "appbar", title };
  const items = (from: number, count: number, extra: Partial<PreviewBlock & { kind: "item" }> = {}) =>
    Array.from(
      { length: count },
      (_, i): PreviewBlock => ({
        kind: "item",
        title: part(from + i),
        meta: "",
        ...extra,
      }),
    );
  const go = (i = 0): PreviewBlock => ({ kind: "button", label: action(i) });
  const rows = (from: number, count: number): PreviewBlock[] =>
    Array.from(
      { length: count },
      (_, i): PreviewBlock => ({
        kind: "row",
        label: part(from + i),
        value: "",
      }),
    );
  const fields = (from: number, count: number): PreviewBlock[] =>
    Array.from({ length: count }, (_, i): PreviewBlock => ({ kind: "field", label: part(from + i) }));
  const chips = (count: number): PreviewBlock => ({
    kind: "chips",
    items: Array.from({ length: count }, () => "      "),
    active: n % count,
  });
  const chart = (count: number): PreviewBlock => ({
    kind: "chart",
    label: part(0),
    values: Array.from({ length: count }, (_, i) => 0.28 + ((seed(`${screen.id}${i}`) % 70) + 1) / 100),
  });

  const body = ((): PreviewBlock[] => {
    switch (screen.pattern) {
      case "list":
        return n % 2 === 0
          ? [bar, chips(4), ...items(0, 7, { art: "photo" })]
          : [bar, { kind: "section", title: part(0) }, ...items(1, 7)];
      case "detail":
        return [
          bar,
          { kind: "hero", title: part(0), art: "photo" },
          { kind: "section", title: part(1) },
          ...rows(2, 4),
          { kind: "section", title: part(6) },
          ...items(7, 2),
          go(),
        ];
      case "form":
        return [bar, ...fields(0, 5), { kind: "toggle", label: part(5), on: true }, go()];
      case "dashboard":
        return [
          bar,
          {
            kind: "stat",
            items: [
              { label: "", value: "" },
              { label: "", value: "" },
            ],
          },
          chart(7),
          { kind: "section", title: part(1) },
          ...items(2, 4),
        ];
      case "search":
        return [
          bar,
          { kind: "field", label: action(0), icon: "search" },
          chips(4),
          ...items(0, 6, { art: "photo" }),
        ];
      case "auth":
        return [
          { kind: "hero", title },
          ...fields(0, 2),
          go(),
          { kind: "button", label: action(1), tone: "secondary" },
        ];
      case "profile":
        return [
          { kind: "appbar", title, trailing: "avatar" },
          { kind: "item", title: part(0), meta: "", art: "person" },
          { kind: "section", title: part(1) },
          ...rows(2, 4),
          { kind: "section", title: part(6) },
          { kind: "toggle", label: part(7), on: true },
          { kind: "toggle", label: part(8), on: false },
        ];
      case "settings":
        return [
          bar,
          ...Array.from(
            { length: 8 },
            (_, i): PreviewBlock => ({
              kind: "toggle",
              label: part(i),
              on: ((n >> i) & 1) === 1,
            }),
          ),
        ];
      case "onboarding":
        return [
          { kind: "hero", title, art: "photo" },
          { kind: "section", title: part(0) },
          ...items(1, 4),
          { kind: "progress", label: "", value: 0.4 },
          go(),
        ];
      case "checkout":
        return [
          bar,
          ...items(0, 3, { art: "photo", price: "" }),
          ...rows(3, 3),
          { kind: "row", label: part(6), value: "", strong: true },
          go(),
        ];
      case "confirmation":
        return [
          { kind: "hero", title },
          { kind: "notice", text: part(0) || title, tone: "ok" },
          ...rows(1, 5),
          { kind: "section", title: part(6) },
          ...items(7, 1),
          go(),
        ];
      case "status":
        return [
          bar,
          { kind: "progress", label: part(0), value: 0.35 + (n % 40) / 100 },
          ...items(1, 6, { badge: " " }),
        ];
      case "calendar":
        return [
          bar,
          {
            kind: "calendar",
            active: 8 + (n % 12),
            marked: [3, 9, 14, 17, 22, 25, 29].map((d) => ((d + n) % 30) + 1),
          },
          ...items(0, 4),
        ];
      case "map":
        return [bar, { kind: "map", pins: 3 + (n % 3), route: n % 2 === 0 }, ...items(0, 3), go()];
      case "chat":
        return [
          bar,
          {
            kind: "chat",
            lines: [
              { from: "them", text: "" },
              { from: "me", text: "" },
              { from: "them", text: "" },
              { from: "them", text: "" },
              { from: "me", text: "" },
              { from: "them", text: "" },
              { from: "me", text: "" },
            ],
          },
          { kind: "field", label: "" },
        ];
      case "report":
        return [bar, chart(8), ...rows(1, 4), { kind: "section", title: part(5) }, ...items(6, 3)];
      case "notifications":
        return [{ kind: "appbar", title, trailing: "bell" }, ...items(0, 8, { badge: " " })];
      case undefined:
        return [bar, { kind: "section", title: part(0) }, ...items(1, 5), go()];
    }
  })();
  if (tabs && tabs.items.length > 1) body.push({ kind: "tabs", items: tabs.items, active: tabs.active });
  return { id: screen.id, name: screen.name, blocks: body };
}

/** Before anything is known but the idea: a calm first screen with the person's own title. */
export function firstSketch(title: string): PreviewScreen {
  return {
    id: "first",
    name: "First screen",
    blocks: [
      { kind: "appbar", title: shorten(title, 24) },
      { kind: "hero", title: "" },
      { kind: "section", title: "" },
      { kind: "item", title: "", meta: "" },
      { kind: "item", title: "", meta: "" },
      { kind: "item", title: "", meta: "" },
    ],
  };
}

/** Colours for a project without a drawing of its own: calm, readable, and never the site's coral. */
const ACCENTS = ["#2563a8", "#1f6f5c", "#7a4a9e", "#a24b2f", "#2a6f7f", "#55613a"] as const;

export const accentFor = (title: string): string => ACCENTS[seed(title) % ACCENTS.length] as string;

export function firstModel(title: string): PreviewModel {
  return { appName: title, accent: accentFor(title), screens: [firstSketch(title)] };
}
