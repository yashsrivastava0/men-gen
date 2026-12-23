import { cardOf } from "~/demo/recordings";
import { blankProject, projectsLoaded, type SavedProject, useProjects } from "./projects";
import type { ProjectSummary } from "./status";
import type { TimedCommand } from "./types";

/**
 * An example project ready-made: the commands that led to where it stands. The times count back from the
 * moment it was last touched, which is `minutesAgo` before someone gets it.
 */
export interface Seed {
  slug: string;
  minutesAgo: number;
  startedAt: number;
  commands: TimedCommand[];
  /** The last event of its log. */
  seq: number;
  summary: ProjectSummary;
}

/** A new project, moved on to where the seed stands. */
export function grown(project: SavedProject, seed: Seed): SavedProject {
  const end = Date.now() - seed.minutesAgo * 60_000;
  return {
    ...project,
    startedAt: end + seed.startedAt,
    commands: seed.commands.map((c) => ({ ...c, at: end + c.at })),
    updatedAt: end,
    seen: { seq: seed.seq, at: end },
    summary: seed.summary,
  };
}

let adding: Promise<void> | null = null;

/**
 * Puts the examples in the list, once and all together. Deleting them does not bring them back. A visit
 * that ends before they are here, or has no connection, leaves them for the next one.
 */
export async function addExamples(): Promise<void> {
  await projectsLoaded();
  if (useProjects.getState().seeded) return;
  adding ??= import("~/demo/recordings/seeds.json")
    .then((file) => {
      const examples: Record<string, SavedProject> = {};
      for (const seed of file.default as unknown as Seed[]) {
        const card = cardOf(seed.slug);
        if (!card) continue;
        const { idea, title } = card;
        const project = grown(blankProject({ idea, title, recording: card.slug, own: false }), seed);
        examples[project.id] = { ...project, seeded: true };
      }
      useProjects.setState((s) => ({ seeded: true, projects: { ...s.projects, ...examples } }));
    })
    .catch(() => {})
    .finally(() => {
      adding = null;
    });
  await adding;
}

/** Takes the untouched examples out of the list and returns them, so that they can come back. */
export function putExamplesAway(): SavedProject[] {
  const all = Object.values(useProjects.getState().projects);
  const gone = all.filter((p) => p.seeded);
  const rest = all.filter((p) => !p.seeded).map((p) => [p.id, p]);
  useProjects.setState({ projects: Object.fromEntries(rest) });
  return gone;
}

/** Brings the examples into the list again, new ones where they were put away before. */
export async function bringExamplesBack(): Promise<void> {
  await projectsLoaded();
  if (Object.values(useProjects.getState().projects).some((p) => p.seeded)) return;
  useProjects.setState({ seeded: false });
  await addExamples();
}
