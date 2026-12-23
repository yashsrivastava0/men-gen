import type { PlanApp, PlanArea, PlanJourney, PlanOutline, PlanRole, PlanScreen } from "~/session/types";
import type { MapApp } from "./map/layout";

/** The plan as it is read: apps, their areas, their screens, in order, with everything looked up once. */
export interface PlanIndex {
  apps: AppEntry[];
  /** Every screen in reading order: app by app, area by area, and what waits for later at the end. */
  screens: ScreenEntry[];
  /** How many of them are in the first version. */
  first: number;
  areas: AreaEntry[];
  roles: PlanRole[];
  journeys: PlanJourney[];
  screen: (id: string | null) => ScreenEntry | undefined;
  /** The names of kinds of user, in the plan's order; "Everyone" when it is all of them. */
  who: (roleIds: readonly string[]) => string[];
  /** Where a screen comes up: the journey and the number of the step, once per journey. */
  journeysWith: (screenId: string) => { journey: PlanJourney; step: number }[];
}

export interface ScreenEntry {
  screen: PlanScreen;
  area: PlanArea;
  app: PlanApp;
  /** It waits for a later version. */
  later: boolean;
}

export interface AreaEntry {
  area: PlanArea;
  app: PlanApp;
  /** Its screens in the first version. */
  screens: ScreenEntry[];
}

export interface AppEntry {
  app: PlanApp;
  areas: AreaEntry[];
  later: ScreenEntry[];
}

const NO_APP: PlanApp = { id: "app", name: "", kind: "phone" };

/**
 * `waiting` are the features the person moved to a later version: a screen that only serves those waits
 * too. A screen or an area that points to something missing is still shown, in the first place there is.
 */
export function readPlan(outline: PlanOutline, waiting: readonly string[] = []): PlanIndex {
  const later = new Set(waiting);
  const waits = (s: PlanScreen) =>
    s.release === "later" ||
    (Boolean(s.featureIds?.length) && s.featureIds?.every((id) => later.has(id)) === true);

  const planApps = outline.apps.length > 0 ? outline.apps : [NO_APP];
  const known = new Set(planApps.map((a) => a.id));
  const fallback = planApps[0] as PlanApp;
  const areasOf = new Set(outline.areas.map((a) => a.id));
  const lost = outline.screens.filter((s) => !areasOf.has(s.areaId));
  const planAreas: PlanArea[] =
    lost.length > 0
      ? [...outline.areas, { id: "", appId: fallback.id, name: "Other screens", roleIds: [] }]
      : outline.areas;

  const apps = planApps.map((app): AppEntry => {
    const mine = planAreas.filter((a) => a.appId === app.id || (app === fallback && !known.has(a.appId)));
    const entry: AppEntry = { app, areas: [], later: [] };
    for (const area of mine) {
      const screens = outline.screens
        .filter((s) => (areasOf.has(s.areaId) ? s.areaId === area.id : area.id === ""))
        .map((screen): ScreenEntry => ({ screen, area, app, later: waits(screen) }));
      entry.areas.push({ area, app, screens: screens.filter((s) => !s.later) });
      entry.later.push(...screens.filter((s) => s.later));
    }
    return entry;
  });

  const screens = apps.flatMap((a) => [...a.areas.flatMap((x) => x.screens), ...a.later]);
  const byId = new Map(screens.map((s) => [s.screen.id, s]));
  return {
    apps,
    screens,
    first: screens.filter((s) => !s.later).length,
    areas: apps.flatMap((a) => a.areas),
    roles: outline.roles,
    journeys: outline.journeys,
    screen: (id) => (id === null ? undefined : byId.get(id)),
    who: (roleIds) =>
      outline.roles.length > 1 && outline.roles.every((r) => roleIds.includes(r.id))
        ? ["Everyone"]
        : outline.roles.filter((r) => roleIds.includes(r.id)).map((r) => r.name),
    journeysWith: (screenId) =>
      outline.journeys.flatMap((journey) => {
        const at = journey.steps.findIndex((s) => s.screenId === screenId);
        return at < 0 ? [] : [{ journey, step: at + 1 }];
      }),
  };
}

/** The menu of a portal: its areas, and the one this screen lies in. */
export function menuOf(index: PlanIndex, { app, area }: ScreenEntry): { items: string[]; active: number } {
  const areas = index.areas.filter((a) => a.app.id === app.id).map((a) => a.area);
  return { items: areas.map((a) => a.name), active: areas.indexOf(area) };
}

/** The place of an app's screens that wait: a field of its own, after the others. */
export const laterField = (appId: string) => `${appId}:later`;

/** The plan in the terms of the map. */
export const mapApps = (index: PlanIndex): MapApp[] =>
  index.apps.map(({ app, areas, later }) => ({
    id: app.id,
    name: app.name,
    kind: app.kind,
    areas: [
      ...areas
        .filter((a) => a.screens.length > 0)
        .map(({ area, screens }) => ({
          id: area.id,
          name: area.name,
          screens: screens.map((s) => s.screen.id),
        })),
      ...(later.length > 0
        ? [{ id: laterField(app.id), name: "For later", screens: later.map((s) => s.screen.id), later: true }]
        : []),
    ],
  }));
