import seeds from "./examples.json";
import { scenarioById } from "./index";
import type { Approval, DemoProject, Stage } from "./projects";
import { briefDoc, fillAnswers, isStage, planDoc, shortHash, stageIndex } from "./workspace";

/**
 * The example projects a first visit finds on the projects page (examples.json): one per
 * scenario, each at a different stage, so the list shows what every step looks like. They are
 * marked as examples and open like any project: the questions answered with the recommended
 * options, every gate before their stage approved by version and hash.
 */
export interface ExampleSeed {
  scenario: string;
  stage: Stage;
  /** How long ago it last changed, when it is added (the list reads "2 minutes ago"). */
  updatedMinutesAgo: number;
}

export const EXAMPLE_SEEDS: readonly ExampleSeed[] = (seeds as ExampleSeed[]).filter(
  (s) => isStage(s.stage) && scenarioById(s.scenario),
);

/** Each example was started this long before its last change. */
const STARTED_BEFORE_MIN = 40;

const minutesBefore = (now: Date, minutes: number) =>
  new Date(now.getTime() - minutes * 60_000).toISOString();

/**
 * The examples at their stages, without their approvals: an approval names the hash of the
 * document it approves, which is computed asynchronously (`exampleApprovals`).
 */
export function exampleProjects(now: Date = new Date()): DemoProject[] {
  return EXAMPLE_SEEDS.flatMap((seed) => {
    const scenario = scenarioById(seed.scenario);
    if (!scenario) return [];
    const at = stageIndex(seed.stage);
    return [
      {
        id: `example-${scenario.id}`,
        scenarioId: scenario.id,
        idea: scenario.idea,
        title: scenario.title,
        stage: seed.stage,
        answers: at > 0 ? fillAnswers(scenario, {}, "picks") : {},
        researchDone: at > stageIndex("research"),
        briefVersion: 1,
        planVersion: 1,
        example: true,
        createdAt: minutesBefore(now, seed.updatedMinutesAgo + STARTED_BEFORE_MIN),
        updatedAt: minutesBefore(now, seed.updatedMinutesAgo),
      },
    ];
  });
}

async function approve(content: unknown, at: string): Promise<Approval> {
  return { version: 1, hash: await shortHash(content), at };
}

/**
 * The approvals an example needs at its stage: the Brief once past Gate 1, the plan once past
 * Gate 2, each naming the hash of exactly the document shown.
 */
export async function exampleApprovals(
  project: DemoProject,
): Promise<Pick<DemoProject, "briefApproval" | "planApproval">> {
  const scenario = scenarioById(project.scenarioId);
  const at = stageIndex(project.stage);
  if (!scenario) return {};
  const started = Date.parse(project.createdAt);
  const briefAt = new Date(started + (STARTED_BEFORE_MIN / 2) * 60_000).toISOString();
  return {
    briefApproval: at > stageIndex("brief") ? await approve(briefDoc(scenario, project), briefAt) : undefined,
    planApproval:
      at > stageIndex("plan") ? await approve(planDoc(scenario, project), project.updatedAt) : undefined,
  };
}
