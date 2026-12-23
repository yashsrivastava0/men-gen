import { count } from "~/session/wording";
import type { PlanIndex, ScreenEntry } from "../planIndex";

/** Something in the plan a person can go to by its name. */
export interface Place {
  kind: "screen" | "area" | "journey";
  id: string;
  name: string;
  /** Where it belongs, shown beside it. */
  where: string;
  /** What it is found by besides its name. */
  about: string;
  entry?: ScreenEntry;
  /** An area: how many screens it has. */
  size?: number;
}

export interface PlaceGroup {
  value: string;
  items: Place[];
}

const GROUPS: { kind: Place["kind"]; value: string }[] = [
  { kind: "screen", value: "Screens" },
  { kind: "area", value: "Areas" },
  { kind: "journey", value: "Journeys" },
];

/** Everything that can be found, in the order of the plan. */
export function placesIn(index: PlanIndex): Place[] {
  const several = index.apps.length > 1;
  return [
    ...index.screens.map(
      (entry): Place => ({
        kind: "screen",
        id: entry.screen.id,
        name: entry.screen.name,
        where: several ? `${entry.app.name} · ${entry.area.name}` : entry.area.name,
        about: `${entry.screen.purpose} ${index.who(entry.screen.roleIds).join(" ")}`,
        entry,
      }),
    ),
    ...index.areas
      .filter((a) => a.screens.length > 0)
      .map(
        ({ area, app, screens }): Place => ({
          kind: "area",
          id: area.id,
          name: area.name,
          where: `${several ? `${app.name} · ` : ""}${count(screens.length, "screen")}`,
          about: area.purpose ?? "",
          size: screens.length,
        }),
      ),
    ...index.journeys.map(
      (j): Place => ({
        kind: "journey",
        id: j.id,
        name: j.name,
        where: count(j.steps.length, "step"),
        about: `${j.goal ?? ""} ${index.who(j.roleIds).join(" ")}`,
      }),
    ),
  ];
}

/** Small letters without accents: "sesion" finds "Sesión". */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const starts = (text: string, word: string) =>
  text.startsWith(word) ||
  new RegExp(`[^\\p{L}\\p{N}]${word.replace(/[^\p{L}\p{N}]/gu, "\\$&")}`, "u").test(text);

/** How well a place fits one word; the smaller the better, null when it does not. */
function costOf(place: Place, word: string): number | null {
  const name = plain(place.name);
  if (name.startsWith(word)) return 0;
  if (starts(name, word)) return 1;
  if (name.includes(word)) return 3;
  if (starts(plain(place.where), word)) return 4;
  if (starts(plain(place.about), word)) return 6;
  return null;
}

/**
 * The places that fit every word of the question, the best first, in groups; the group with the best one is
 * on top. Without a question the areas and journeys come first, as the contents of the plan.
 */
export function findPlaces(places: readonly Place[], question: string, most = 40): PlaceGroup[] {
  const words = plain(question).split(/\s+/).filter(Boolean);
  if (words.length === 0)
    return [...GROUPS]
      .sort((a, b) => Number(a.kind === "screen") - Number(b.kind === "screen"))
      .map(({ kind, value }) => ({ value, items: places.filter((p) => p.kind === kind).slice(0, most) }))
      .filter((g) => g.items.length > 0);
  const found = places.flatMap((place, order) => {
    let cost = 0;
    for (const word of words) {
      const one = costOf(place, word);
      if (one === null) return [];
      cost += one;
    }
    return [{ place, cost, order }];
  });
  found.sort((a, b) => a.cost - b.cost || a.order - b.order);
  return GROUPS.map(({ kind, value }) => {
    const mine = found.filter((f) => f.place.kind === kind).slice(0, most);
    return { value, best: mine[0]?.cost ?? Number.POSITIVE_INFINITY, items: mine.map((f) => f.place) };
  })
    .filter((g) => g.items.length > 0)
    .sort((a, b) => a.best - b.best)
    .map(({ value, items }) => ({ value, items }));
}

/** Which screens stay lit on the map. */
export interface Filter {
  roleId: string | null;
  /** Only what was added after the research. */
  research: boolean;
}

export const ALL: Filter = { roleId: null, research: false };

/** The screens a filter keeps; null when there is none. */
export function litBy(index: PlanIndex, { roleId, research }: Filter): ReadonlySet<string> | null {
  if (roleId === null && !research) return null;
  return new Set(
    index.screens
      .filter(({ screen }) => roleId === null || screen.roleIds.includes(roleId))
      .filter(({ screen }) => !research || Boolean(screen.fromResearch?.length))
      .map(({ screen }) => screen.id),
  );
}
