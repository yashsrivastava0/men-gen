import type { PreviewBlock, PreviewModel, PreviewScreen } from "~/components/phone/types";
import type { BuildTask, PlanScreen, ProjectState } from "~/session/types";

/** Where the build stands: the screens, the person's yes to them, the data, the tests, done. */
export type Stage = "app" | "look" | "server" | "tests" | "done";

export function stageOf(s: Pick<ProjectState, "build" | "approvals">): Stage | null {
  const { build } = s;
  if (!build) return null;
  if (build.finished) return "done";
  if (build.look) return "look";
  // the yes has been given and the next engine has not reported yet
  const written = build.tasks.every((t) => t.engine !== "app" || t.state === "done");
  if (build.engine === "app" && s.approvals.look && written) return "server";
  return build.engine;
}

/** A screen the build writes, with what the plan says about it. */
export interface BuiltScreen {
  /** Its drawing in the preview model. */
  id: string;
  name: string;
  taskId: string;
  plan: PlanScreen | undefined;
}

export function builtScreens(
  tasks: readonly BuildTask[] | undefined,
  planned: readonly PlanScreen[] | undefined,
): BuiltScreen[] {
  return (tasks ?? []).flatMap((t) => {
    if (!t.screenId) return [];
    const plan = planned?.find((p) => p.id === t.screenId);
    return [{ id: plan?.previewId ?? t.screenId, name: plan?.name ?? t.title, taskId: t.id, plan }];
  });
}

/** What a screen can be tried in. The words are the ones the app itself uses. */
export type Situation = "usual" | "loading" | "empty" | "offline";
export const SITUATION_LABEL: Record<Situation, string> = {
  usual: "As usual",
  loading: "Loading",
  empty: "Nothing there",
  offline: "No signal",
};

const hasList = (screen: PreviewScreen) => screen.blocks.some((b) => b.kind === "item");
export const situationsOf = (screen: PreviewScreen | undefined): Situation[] =>
  screen && hasList(screen) ? ["usual", "loading", "empty", "offline"] : ["usual", "loading", "offline"];

/**
 * The screen in a situation. `from` says where each part stood before, so a tap still finds what it
 * opens (-1: a part that was not there).
 */
export function inSituation(
  screen: PreviewScreen,
  situation: Situation,
): { screen: PreviewScreen; from: number[] } {
  const parts: { block: PreviewBlock; from: number }[] = screen.blocks.map((block, from) => ({
    block,
    from,
  }));
  let next = parts;
  if (situation === "offline") {
    const at = parts[0]?.block.kind === "appbar" ? 1 : 0;
    const text = "No connection. We go on when it is back.";
    next = [
      ...parts.slice(0, at),
      { block: { kind: "notice", tone: "warn", text }, from: -1 },
      ...parts.slice(at),
    ];
  } else if (situation === "empty" && hasList(screen)) {
    const at = parts.findIndex((p) => p.block.kind === "item");
    const gone = new Set<PreviewBlock["kind"]>(["item", "hero", "row", "progress"]);
    const rest = (list: typeof parts) => list.filter((p) => !gone.has(p.block.kind));
    next = [
      ...rest(parts.slice(0, at)),
      { block: { kind: "notice", text: "Nothing here yet." }, from: -1 },
      ...rest(parts.slice(at)),
    ];
  }
  return { screen: { ...screen, blocks: next.map((p) => p.block) }, from: next.map((p) => p.from) };
}

/** Switches and chips stay as the person left them. */
export function asTouched(screen: PreviewScreen, touched: Record<string, boolean | number>): PreviewScreen {
  const blocks = screen.blocks.map((b, i): PreviewBlock => {
    const mine = touched[`${screen.id}:${i}`];
    if (b.kind === "toggle" && typeof mine === "boolean") return { ...b, on: mine };
    if (b.kind === "chips" && typeof mine === "number") return { ...b, active: mine };
    return b;
  });
  return { ...screen, blocks };
}

export const withScreen = (model: PreviewModel, screen: PreviewScreen): PreviewModel => ({
  ...model,
  screens: model.screens.map((s) => (s.id === screen.id ? screen : s)),
});

/** Files by folder, as an editor lists them: the top first, then folders by name. */
export function byFolder<T extends { path: string }>(files: readonly T[]): { folder: string; files: T[] }[] {
  const folders = new Map<string, T[]>();
  for (const file of files) {
    const folder = file.path.slice(0, Math.max(0, file.path.lastIndexOf("/")));
    folders.set(folder, [...(folders.get(folder) ?? []), file]);
  }
  return [...folders]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([folder, list]) => ({ folder, files: list }));
}

export interface Table {
  name: string;
  columns: string[];
  /** Still being written. */
  open: boolean;
}

const plain = (name: string) => name.replace(/_id$/, "").replaceAll("_", " ");
const NOT_A_COLUMN = new Set(["primary", "foreign", "unique", "constraint", "check", "exclude", "like"]);

/** The tables in a database file, also while it is being written: only what is already there. */
export function tablesIn(sql: string): Table[] {
  return [...sql.matchAll(/create table (?:if not exists )?"?([a-z_]\w*)"?\s*\(/gi)].map((m) => {
    const pieces = [""];
    let depth = 1;
    for (let i = m.index + m[0].length; i < sql.length && depth > 0; i++) {
      const c = sql[i] as string;
      if (c === "(") depth++;
      if (c === ")") depth--;
      if (c === "," && depth === 1) pieces.push("");
      else if (depth > 0) pieces[pieces.length - 1] += c;
    }
    const open = depth > 0;
    // the word at the very end may be half written
    const columns = pieces
      .map((p, i) => ({ p: p.trimStart(), last: i === pieces.length - 1 }))
      .filter(({ p, last }) => !(open && last && !/\s/.test(p)))
      .map(({ p }) => /^"?([a-z_]\w*)/i.exec(p)?.[1] ?? "")
      .filter((c) => c && c !== "id" && !NOT_A_COLUMN.has(c.toLowerCase()))
      .map(plain);
    const name = plain(m[1] ?? "");
    return { name: name.charAt(0).toUpperCase() + name.slice(1), columns, open };
  });
}

export const linesIn = (text: string): number => (text ? text.replace(/\n$/, "").split("\n").length : 0);
