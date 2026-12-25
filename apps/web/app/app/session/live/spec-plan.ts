import type {
  Access,
  PlanApp,
  PlanArea,
  PlanCheck,
  PlanDoc,
  PlanJourney,
  PlanOutline,
  PlanRole,
  PlanScreen,
  ScreenPart,
  ScreenPattern,
} from "../types";
import { SCREEN_PATTERNS } from "../types";
import { count } from "../wording";
import { capital, type Json, number, object, rows, text, texts } from "./json";
import { secondYesOf } from "./spec-book";
import {
  checksInWords,
  differencesInWords,
  plainly,
  risksInWords,
  summaryOf,
  whyItWaits,
} from "./spec-words";

/*
 * What Spec says about its plan (views/g15, g2, graph, data, the journeys and a few files of the pack),
 * turned into the plan the pages show. Pure: answers in, plan out (tests/unit/live-spec-plan.test.ts).
 * What Spec does not say is left out; nothing here is a guess about the app.
 */

/** Spec's answers as they came. What is not there yet is null. */
export interface SpecViews {
  g15: unknown;
  g2: unknown;
  graph: unknown;
  data: unknown;
  /** By the journey's id. */
  journeys: Record<string, unknown>;
  tree: unknown;
  /** The second yes of a build book (views/looks); absent for other plans. */
  looks?: unknown;
  /** The texts of a few files, by path. */
  files: Record<string, string>;
}

export const NO_VIEWS: SpecViews = {
  g15: null,
  g2: null,
  graph: null,
  data: null,
  journeys: {},
  tree: null,
  files: {},
};

const unique = <T>(list: readonly T[], key: (item: T) => string): T[] => [
  ...new Map(list.map((item) => [key(item), item])).values(),
];

// ---- first version or later --------------------------------------------------------------------------

export interface Part {
  id: string;
  name: string;
  why?: string;
  /** Spec would let it wait. */
  later: boolean;
  /** Its screens that Spec lets us move. */
  screens: string[];
}

/** More than this many things to decide about, and they are gathered by area. */
const MANY = 24;

interface Item {
  id: string;
  title: string;
  area: string;
  later: boolean;
  movable: boolean;
}

const inventory = (g15: unknown): Item[] =>
  rows(object(g15).inventory).map((i) => ({
    id: text(i.id),
    title: capital(text(i.title)),
    area: capital(text(i.module)),
    later: /^phase 2/i.test(text(i.phase)),
    movable: i.movable === true,
  }));

/**
 * What the person can put off. Spec moves features but lists only screens, without saying which feature a
 * screen serves; it names the features of what waits. So what waits goes by those names. The others go by
 * the part of the title that a screen shares with its details and forms ("Bills", "Bills: detail"), or by
 * their area when that would still be a very long list.
 */
export function partsOf(g15: unknown): Part[] {
  const items = inventory(g15).filter((i) => i.movable && i.id);
  const waits = new Map(rows(object(g15).waiting).map((w) => [capital(text(w.screen)), w]));
  const root = (i: Item) => i.title.split(":")[0]?.trim() || i.title;
  const now = items.filter((i) => !i.later);
  const byArea = new Set(now.map(root)).size > MANY;

  const parts = new Map<string, Omit<Part, "id">>();
  for (const i of [...now, ...items.filter((x) => x.later)]) {
    const waiting = i.later ? waits.get(i.title) : undefined;
    const name = i.later
      ? texts(waiting?.features).map(capital).join(", ") || root(i)
      : byArea
        ? i.area || root(i)
        : root(i);
    const key = `${i.later}:${name.toLowerCase()}`;
    const part = parts.get(key);
    if (part) part.screens.push(i.id);
    else {
      const why = whyItWaits(text(waiting?.why));
      parts.set(key, { name, later: i.later, screens: [i.id], ...(why ? { why } : {}) });
    }
  }
  return [...parts.values()].map((part, i) => ({ id: `part-${i + 1}`, ...part }));
}

/** What has to move when the person wants exactly these parts to wait. */
export const movesFor = (parts: readonly Part[], later: readonly string[]) =>
  parts
    .filter((p) => p.later !== later.includes(p.id))
    .flatMap((p) => p.screens.map((item) => ({ item, to: p.later ? "in" : "later" })));

// ---- the shape of the plan ---------------------------------------------------------------------------

const IMPORTANCE: Record<string, ScreenPart["importance"]> = {
  must: "must",
  usually: "should",
  could: "could",
};

/** Apps, kinds of user, areas and screens, as soon as Spec has decided them. */
export function outlineOf(views: SpecViews, parts: readonly Part[] = []): PlanOutline {
  const g15 = object(views.g15);
  const g2 = object(views.g2);
  const appMap = rows(g15.app_map).length > 0 ? rows(g15.app_map) : rows(g2.app_map);

  const apps: PlanApp[] = appMap.map((a, i) => ({
    id: `app-${i + 1}`,
    name: capital(text(a.name)) || "The app",
    kind: /web/i.test(text(a.kind)) ? "web" : "phone",
  }));
  const appBy = new Map(apps.map((a) => [a.name, a.id]));
  const firstApp = apps[0]?.id ?? "app-1";

  const roles: PlanRole[] = rows(g15.roles).map((r, i) => ({
    id: `role-${i + 1}`,
    name: capital(text(r.name)),
    ...(text(r.goal) ? { goal: capital(text(r.goal)) } : {}),
  }));
  const roleBy = new Map(roles.map((r) => [r.name, r.id]));
  const rolesOf = (names: unknown): string[] =>
    texts(names).flatMap((name) => roleBy.get(capital(name)) ?? []);

  const written = new Map(rows(g2.content_maps).map((m) => [text(m.id), m]));
  const inApp = new Map(rows(object(views.graph).nodes).map((n) => [text(n.id), capital(text(n.app))]));
  const files = readFiles(views.files);
  const serves = new Map<string, string[]>();
  for (const p of parts) for (const id of p.screens) serves.set(id, [...(serves.get(id) ?? []), p.id]);

  const areas = new Map<string, PlanArea>();
  const screens = inventory(g15)
    .filter((i) => i.id)
    .map((i): PlanScreen => {
      const card = written.get(i.id);
      const appId = appBy.get(inApp.get(i.id) || capital(text(card?.app))) ?? firstApp;
      const areaName = i.area || "Screens";
      const areaId = `${appId}/${areaName.toLowerCase()}`;
      const roleIds = rolesOf(card?.roles);
      const area = areas.get(areaId);
      if (area) area.roleIds = [...new Set([...area.roleIds, ...roleIds])];
      else {
        const purpose = files.purposes.get(areaName);
        areas.set(areaId, {
          id: areaId,
          appId,
          name: areaName,
          roleIds,
          ...(purpose ? { purpose } : {}),
        });
      }
      const pattern = files.kinds.get(i.id);
      const movable = serves.get(i.id);
      return {
        id: i.id,
        areaId,
        name: i.title,
        purpose: plainly(text(card?.purpose)),
        roleIds,
        // while the person decides, a part that can move is not settled yet
        release: i.later && !movable ? "later" : "first",
        ...(pattern ? { pattern } : {}),
        ...(movable ? { featureIds: movable } : {}),
        ...(card ? wordsOf(card) : {}),
      };
    });
  // the names of the areas come in the order of the app they belong to
  const order = new Map(
    appMap.flatMap((a, i) => texts(a.modules).map((m, at) => [`app-${i + 1}/${m.toLowerCase()}`, at])),
  );
  return {
    apps,
    roles,
    areas: [...areas.values()].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)),
    screens,
    journeys: journeysOf(g2, views.journeys, rolesOf),
  };
}

/** What a screen holds, what one can do there and what it says when something is the matter. */
function wordsOf(card: Json): Pick<PlanScreen, "parts" | "states" | "actions"> {
  const parts = rows(card.regions).flatMap((r): ScreenPart[] => {
    const importance = IMPORTANCE[text(r.importance)];
    return importance && text(r.name)
      ? [{ name: capital(text(r.name)), text: plainly(text(r.text)), importance }]
      : [];
  });
  return {
    parts,
    states: rows(card.states)
      .filter((s) => text(s.name) && text(s.text))
      .map((s) => ({ name: capital(text(s.name)), text: plainly(text(s.text)) })),
    actions: unique(
      rows(card.actions)
        .map((a) => capital(text(a.label)))
        .filter(Boolean),
      (a) => a,
    ),
  };
}

function journeysOf(
  g2: Json,
  told: Record<string, unknown>,
  rolesOf: (names: unknown) => string[],
): PlanJourney[] {
  const flows = rows(g2.flows).filter((f) => text(f.id));
  return [...flows.filter((f) => f.main === true), ...flows.filter((f) => f.main !== true)].map((flow) => {
    const id = text(flow.id);
    const journey = object(told[id]);
    let before = "";
    const steps = rows(journey.steps).flatMap((s) => {
      const says = sentence(text(s.says));
      // two screens of one step say the same: then the second goes by its name
      const line = says && says !== before ? says : capital(text(s.title));
      before = says;
      const screenId = text(s.screen_id);
      return line ? [{ text: line, ...(screenId ? { screenId } : {}) }] : [];
    });
    const exceptions = rows(journey.unhappy_paths).map((u) =>
      [text(u.what), text(u.recovery)].filter(Boolean).map(capital).join(" "),
    );
    return {
      id,
      name: capital(text(flow.title)),
      roleIds: rolesOf(flow.roles),
      // "1. Choose a class. (on Class Details)" is all there is when the journey itself did not come
      steps:
        steps.length > 0
          ? steps
          : texts(flow.steps).map((s) => ({
              text: sentence(s.replace(/^\d+\.\s*/, "").replace(/\s*\(on [^()]*\)$/, "")),
            })),
      ...(exceptions.length > 0 ? { exceptions } : {}),
    };
  });
}

/** One step of a journey stands on its own: a capital, no full stop. */
const sentence = (line: string) => capital(line.replace(/\.$/, ""));

// ---- the files Spec writes for the build ---------------------------------------------------------------

export const LOOK_FILE = "global/design-direction.md";
const AREA_FILE = /^modules\/[^/]+\/module\.md$/;
export const screenFile = (id: string) => `screens/${id}.md`;

export const pathsOf = (tree: unknown): string[] =>
  rows(object(tree).files)
    .map((f) => text(f.path))
    .filter(Boolean);

/** The few files that say what no view does: the kind of each screen, what an area is for, and the look. */
export const filesToRead = (tree: unknown): string[] =>
  pathsOf(tree).filter((path) => AREA_FILE.test(path) || path === LOOK_FILE);

const isPattern = (word: string): word is ScreenPattern =>
  (SCREEN_PATTERNS as readonly string[]).includes(word);

function readFiles(files: Record<string, string>) {
  const kinds = new Map<string, ScreenPattern>();
  const purposes = new Map<string, string>();
  for (const [path, content] of Object.entries(files)) {
    if (AREA_FILE.test(path)) {
      const [title = "", second = ""] = content.split("\n");
      if (second && !/^[a-z]+:/.test(second))
        purposes.set(capital(title.replace(/^#\s*/, "").trim()), second.trim());
      // "- SCR-003 Weekly Timetable (calendar)"
      for (const [, id = "", kind = ""] of content.matchAll(/^- (\S+) .*\((\w+)\)\s*$/gm))
        if (isPattern(kind)) kinds.set(id, kind);
    } else if (path.startsWith("screens/")) {
      const id = /^id: (\S+)/m.exec(content)?.[1] ?? "";
      const kind = /\bscreen_type: (\w+)/.exec(content)?.[1] ?? "";
      if (id && isPattern(kind)) kinds.set(id, kind);
    }
  }
  return { kinds, purposes };
}

/** Screens whose kind is still unknown: a small plan has no file for its areas, only one for each screen. */
export function screensWithoutKind(views: SpecViews): string[] {
  const { kinds } = readFiles(views.files);
  const paths = new Set(pathsOf(views.tree));
  return inventory(views.g15).flatMap((i) => {
    const path = screenFile(i.id);
    return !kinds.has(i.id) && paths.has(path) ? [path] : [];
  });
}

/** "DIR-S001 Morning Breath: mood calm_trust; ..." and "seed colour: #D9773F". */
function lookOf(content: string | undefined): PlanDoc["look"] {
  const [, name = "", rest = ""] = /^\S+ ([^:\n]+): (.*)$/m.exec(content ?? "") ?? [];
  const mood = /\bmood (\w+)/.exec(rest)?.[1]?.replaceAll("_", " ") ?? "";
  const accent = /^seed colour: (#[0-9a-f]{6})\b/im.exec(content ?? "")?.[1] ?? "";
  return { words: [name, capital(mood)].filter(Boolean), accent };
}

// ---- the finished plan -----------------------------------------------------------------------------------

const ABOUT: Record<string, string> = { money: "Money", legal: "The law", identity: "Who people are" };
const DOUBT: Record<string, string> = {
  unverified: "We could not check this.",
  single_source: "Only one source says this.",
};

export function planOf(views: SpecViews, version: number): PlanDoc {
  const doc = planFrom(views, version);
  const book = secondYesOf(views.looks);
  // what is open and what could not be finished stands on the page of the second yes
  return book ? { ...doc, book, confirm: [], risks: [] } : doc;
}

function planFrom(views: SpecViews, version: number): PlanDoc {
  const g15 = object(views.g15);
  const g2 = object(views.g2);
  const outline = outlineOf(views);
  const differences = differencesInWords(g2.differences_from_brief);
  const notes = rows(g2.banners).map((b): Json => ({ text: text(b.message), severity: "warning" }));
  return {
    ...outline,
    version,
    hash: text(g2.content_hash),
    summary: summaryOf(text(object(g2.summary).text)),
    data: rows(object(views.data).entities)
      .filter((e) => e.later !== true && text(e.name))
      .map((e, i) => ({
        id: `data-${i + 1}`,
        name: capital(text(e.name)),
        plain: plainly(text(e.plain)),
        // "starts at (date, required)": the kind of value is for the build
        fields: texts(e.fields).map((f) => capital(f.replace(/\s*\([^()]*\)$/, ""))),
        states: texts(e.lifecycle),
      })),
    access: accessOf(outline),
    differences: differences.lines,
    ...(differences.details.length > 0 ? { differenceDetails: differences.details } : {}),
    confirm: unique(rows(g2.confirm_list), (c) => text(c.text)).map((c, i) => {
      const [, said = "", doubt = ""] =
        /^(.*?)(?:\s*\((unverified|single_source)\))?$/s.exec(text(c.text)) ?? [];
      return {
        id: `confirm-${i + 1}`,
        about: ABOUT[text(c.category)] ?? "To confirm",
        text: [plainly(said), DOUBT[doubt]].filter(Boolean).join(" "),
      };
    }),
    risks: risksInWords([...rows(g2.risks), ...notes]),
    storeRules: rows(g2.store_rules).map((r) => {
      const url = text(r.source);
      return {
        store: text(r.store),
        text: text(r.plain),
        ...(url.startsWith("https://") ? { url } : {}),
      };
    }),
    later: laterOf(g15),
    added: [],
    notes: [],
    look: lookOf(views.files[LOOK_FILE]),
    check: checkOf(g2),
    files: rows(object(views.tree).files)
      .filter((f) => text(f.path))
      .map((f) => ({ path: text(f.path), size: number(f.tokens) ?? 0 })),
  };
}

/** Which kind of user gets into which area: worked out from the screens Spec lets them see. */
function accessOf({ areas, roles, screens }: PlanOutline): PlanDoc["access"] {
  const first = screens.filter((s) => s.release === "first");
  if (roles.length === 0 || !first.some((s) => s.roleIds.length > 0)) return [];
  return areas.flatMap((area) => {
    const mine = first.filter((s) => s.areaId === area.id);
    if (mine.length === 0) return [];
    const levels = roles.map((r): Access => {
      const seen = mine.filter((s) => s.roleIds.includes(r.id)).length;
      return seen === 0 ? "none" : seen === mine.length ? "full" : "some";
    });
    return [{ areaId: area.id, levels }];
  });
}

/** What waits, by the features Spec names; a screen without one goes by its own name. */
function laterOf(g15: Json): PlanDoc["later"] {
  const why = new Map(rows(g15.waiting).map((w) => [capital(text(w.screen)), w]));
  return unique(
    inventory(g15)
      .filter((i) => i.later)
      .map((i) => {
        const w = why.get(i.title);
        const reason = whyItWaits(text(w?.why));
        return {
          name: texts(w?.features).map(capital).join(", ") || i.title,
          ...(reason ? { why: reason } : {}),
        };
      }),
    (l) => l.name,
  );
}

/** What our own checks left open, and what the second reading did if there was one. */
function checkOf(g2: Json): PlanCheck {
  const open = checksInWords(g2.blocking_checks, g2.blocking_checks_total);
  const items: PlanCheck["items"] = open.texts.map((words, i) => ({
    id: `check-${i + 1}`,
    text: words,
    blocking: true,
    ours: true,
  }));
  const verify = object(g2.verify);
  const read = verify.enabled === true;
  const found = number(verify.findings) ?? 0;
  if (read && found > 0) {
    const serious = number(verify.open_blockers) ?? 0;
    const mended = number(verify.patches) ?? 0;
    items.push({
      id: "check-read",
      text: [
        `The second reading found ${count(found, "thing")}${serious > 0 ? `, ${serious} of them serious` : ""}.`,
        mended > 0 ? `${count(mended, "correction")} ${mended === 1 ? "was" : "were"} made.` : "",
      ]
        .filter(Boolean)
        .join(" "),
      blocking: false,
    });
  }
  const details = open.details.length > 0 ? { details: open.details } : {};
  if (items.length > 0) return { state: "needs_you", items, ...details };
  return { state: read ? "passed" : "not_run", items };
}
