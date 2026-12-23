import { cardOf, loadRecording } from "~/demo/recordings";
import { direct, playTo, type Until } from "./director";
import { blankProject, projectsLoaded, type SavedProject, useProjects } from "./projects";
import { emptyState, reduce } from "./reducer";
import { type ProjectSummary, summarize } from "./status";

/*
 * What needs the director: projects that begin at some later step, and where one stands by now. It is
 * apart from projects.ts because the homepage only saves an idea and must not load the playing for that.
 */

/** A project that is already at some step, as if someone had agreed with everything until now. */
export async function projectAt(slug: string, until: Until, minutesAgo = 0): Promise<SavedProject> {
  const recording = await loadRecording(slug);
  const { idea, title } = recording;
  const end = Date.now() - minutesAgo * 60_000;
  const { startedAt, commands } = playTo(recording, { idea, title }, until, end);
  const log = direct({ recording, project: { idea, title, startedAt }, commands });
  return {
    ...blankProject({ idea, title, recording: slug, own: false }),
    startedAt,
    commands,
    updatedAt: end,
    seen: { seq: log.at(-1)?.seq ?? 0, at: end },
    summary: summarize(reduce(emptyState(), log)),
  };
}

/** What a new list starts with: one example at every kind of moment. */
const SEEDS: readonly { slug: string; until: Until; minutesAgo: number }[] = [
  { slug: "yoga-studio", until: "brief", minutesAgo: 24 },
  { slug: "table-ordering", until: "build", minutesAgo: 95 },
  { slug: "produce-market", until: "research", minutesAgo: 60 * 5 },
  { slug: "freight-fleet", until: "plan", minutesAgo: 60 * 26 },
];

let adding: Promise<void> | null = null;

/**
 * Puts the examples in the list, once and all together. Deleting them does not bring them back. A visit
 * that ends before they are here, or has no connection, leaves them for the next one.
 */
export async function addExamples(): Promise<void> {
  await projectsLoaded();
  if (useProjects.getState().seeded) return;
  const seeds = SEEDS.filter(({ slug }) => cardOf(slug));
  adding ??= Promise.all(seeds.map((x) => projectAt(x.slug, x.until, x.minutesAgo)))
    .then((list) => {
      const examples = Object.fromEntries(list.map((p) => [p.id, { ...p, seeded: true }]));
      useProjects.setState((s) => ({ seeded: true, projects: { ...s.projects, ...examples } }));
    })
    .catch(() => {})
    .finally(() => {
      adding = null;
    });
  await adding;
}

/** Where a project stands now, also when it went on by itself since it was last open. */
export async function summaryNow(project: SavedProject): Promise<ProjectSummary> {
  if (project.source !== "example" || project.summary.turn !== "mobigen") return project.summary;
  const recording = await loadRecording(project.recording);
  const now = Date.now();
  const log = direct({ recording, project, commands: project.commands });
  return summarize(
    reduce(
      emptyState(),
      log.filter((e) => e.at <= now),
    ),
  );
}
