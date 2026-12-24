import { loadRecording } from "~/demo/recordings";
import { direct, playTo, type Until } from "./director";
import { blankProject, type SavedProject } from "./projects";
import { emptyState, reduce } from "./reducer";
import { grown, type Seed } from "./seeds";
import { type ProjectSummary, summarize } from "./status";

/*
 * What needs the director and a recording: projects that begin at some later step, and a project that is
 * being worked on while its page is closed. The list of projects fetches this only for such a project; the
 * examples it starts with come ready-made (seeds.ts).
 */

/** An example at some step, as if someone had agreed with everything until now; its times count back from 0. */
async function seedAt(slug: string, until: Until, minutesAgo: number): Promise<Seed> {
  const recording = await loadRecording(slug);
  const { idea, title } = recording;
  const played = playTo(recording, { idea, title }, until, 0);
  const startedAt = Math.round(played.startedAt);
  const commands = played.commands.map((c) => ({ ...c, at: Math.round(c.at) }));
  const log = direct({ recording, project: { idea, title, startedAt }, commands });
  const summary = summarize(reduce(emptyState(), log));
  return { slug, minutesAgo, startedAt, commands, seq: log.at(-1)?.seq ?? 0, summary };
}

/** A project that is already at some step. */
export async function projectAt(slug: string, until: Until, minutesAgo = 0): Promise<SavedProject> {
  const { idea, title } = await loadRecording(slug);
  return grown(
    blankProject({ idea, title, recording: slug, own: false }),
    await seedAt(slug, until, minutesAgo),
  );
}

/** What a new list starts with: one example at every kind of moment. */
const SEEDS: readonly [slug: string, until: Until, minutesAgo: number][] = [
  ["yoga-studio", "brief", 24],
  ["table-ordering", "build", 95],
  ["produce-market", "research", 60 * 5],
  ["freight-fleet", "plan", 60 * 26],
];

/** The content of demo/recordings/seeds.json; tests/unit/projects-seeds.test.ts writes and checks it. */
export const exampleSeeds = (): Promise<Seed[]> => Promise.all(SEEDS.map((seed) => seedAt(...seed)));

/** Follows a project that is being worked on: calls back with where it stands, until it waits again. */
export function follow(project: SavedProject, tell: (summary: ProjectSummary) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let over = false;
  void loadRecording(project.recording)
    .then((recording) => {
      const log = direct({ recording, project, commands: project.commands });
      let state = emptyState();
      let given = 0;
      const step = () => {
        if (over) return;
        const due = log.slice(given).filter((e) => e.at <= Date.now());
        given += due.length;
        if (due.length > 0) {
          state = reduce(state, due);
          tell(summarize(state));
        }
        if (given < log.length) timer = setTimeout(step, 1000);
      };
      step();
    })
    // without a connection the list keeps saying what it knew
    .catch(() => {});
  return () => {
    over = true;
    clearTimeout(timer);
  };
}
