import { readFileSync } from "node:fs";
import { rows } from "~/session/live/json";
import { NO_VIEWS, type SpecViews } from "~/session/live/spec-plan";
import { type SpecEvent, specEvent } from "~/session/live/spec-story";

/** Spec's own answers, saved from practice runs: 1 is a small app that ended half way, 3 a large one. */
const FOLDER = new URL("../../../../../docs/frontend/handoff-2026-12-23/agent-answers/", import.meta.url);

export type SavedRun = "spec-run-1" | "spec-run-3";

export const saved = (run: SavedRun, name: string): unknown =>
  JSON.parse(readFileSync(new URL(`${run}/${name}.json`, FOLDER), "utf8"));

/** Some are saved with their status, some are only the answer. */
export function answer(run: SavedRun, name: string): unknown {
  const kept = saved(run, name);
  return typeof kept === "object" && kept !== null && "body" in kept ? kept.body : kept;
}

export const savedViews = (run: SavedRun): SpecViews => ({
  ...NO_VIEWS,
  g15: answer(run, "view-g15"),
  g2: answer(run, "view-g2"),
  graph: answer(run, "view-graph"),
  data: answer(run, "view-data"),
  tree: answer(run, "pack-tree"),
});

export const savedEvents = (run: SavedRun): SpecEvent[] =>
  rows(saved(run, "events")).map((e) => specEvent(e, Number(e.seq)));
