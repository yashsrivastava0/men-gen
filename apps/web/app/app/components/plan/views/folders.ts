import type { PlanFile } from "~/session/types";

export interface Folder {
  /** "" for the top. */
  path: string;
  name: string;
  folders: Folder[];
  files: { path: string; name: string }[];
  /** All files in it, also further down. */
  many: number;
}

/** The files as folders, both in the order of the plan. */
export function foldersOf(files: readonly PlanFile[]): Folder {
  const top: Folder = { path: "", name: "", folders: [], files: [], many: 0 };
  for (const { path } of files) {
    const parts = path.split("/").filter(Boolean);
    const name = parts.pop() ?? path;
    let at = top;
    at.many++;
    for (const part of parts) {
      let next = at.folders.find((f) => f.name === part);
      if (!next) {
        next = { path: at.path ? `${at.path}/${part}` : part, name: part, folders: [], files: [], many: 0 };
        at.folders.push(next);
      }
      at = next;
      at.many++;
    }
    at.files.push({ path, name });
  }
  return top;
}

/** The folders on the way to a file, from the top down. */
export const wayTo = (path: string): string[] =>
  path
    .split("/")
    .slice(0, -1)
    .map((_, i, parts) => parts.slice(0, i + 1).join("/"));

/** What the planner puts into a folder of this name, for someone who has never seen one. */
const MEANS: Record<string, string> = {
  api: "How the app talks to its server",
  apps: "What belongs to which app",
  contract: "How the app talks to its server",
  data: "What the app remembers",
  "data-model": "What the app remembers",
  design: "Colours, type and spacing",
  global: "Words, look and rules for all of it",
  journeys: "What people do, step by step",
  modules: "One folder for each area",
  rules: "What must always be true",
  screens: "One file for each screen",
  tasks: "The order of the work",
};

export const folderMeans = (name: string): string | undefined => MEANS[name];
