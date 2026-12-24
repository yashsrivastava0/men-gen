import { CARDS } from "~/demo/recordings";
import { projectAt } from "~/session/examples";
import type { SavedProject } from "~/session/projects";

/** Every example project at every step, worked out while this file loads (setup.ts loads it once). */
export const PLACES = ["questions", "brief", "research", "plan", "build", "end"] as const;
export type Place = (typeof PLACES)[number];

const all: Record<string, SavedProject> = {};
for (const { slug } of CARDS)
  for (const place of PLACES) all[`${slug}/${place}`] = await projectAt(slug, place);

export default all;
