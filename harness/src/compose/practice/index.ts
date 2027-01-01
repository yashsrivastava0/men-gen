/**
 * What the practice workers hand in: plain code that reads the app model and writes simple, working files for each role,
 * so that the whole pipeline can be proven with no key (PLAN.md, "practice mode"). The same model gives the same bytes.
 */
import type { AppModel, BuildPaths, RoleName, StateStore, TaskRecord } from '../../contracts/index.ts';
import type { PracticeAnswers } from '../../models/index.ts';
import { artDirector } from './art-director.ts';
import { backend } from './backend.ts';
import { calls } from './calls.ts';
import { data } from './data.ts';
import { editor } from './editor.ts';
import { example } from './example.ts';
import { fixer } from './fixer.ts';
import { kit } from './kit.ts';
import { loadModel } from './load-model.ts';
import { reviewer } from './reviewer.ts';
import { rules } from './rules.ts';
import { screen } from './screen.ts';
import { sharedFixer } from './shared-fixer.ts';
import { testWriter } from './test-writer.ts';
import type { PracticeAnswer, PracticeRole } from './types.ts';

export type { PracticeAnswer, PracticeFile } from './types.ts';

const ROLES: Record<RoleName, PracticeRole> = {
  'art-director': artDirector, rules, calls, data, kit, example, screen, 'test-writer': testWriter,
  reviewer, 'shared-fixer': sharedFixer, fixer, editor, backend,
};

export interface PracticeSource { paths: BuildPaths; state: StateStore }

/** One task's answer from the model; or, for the practice model, a function that finds task and model itself. */
export function practiceAnswers(model: AppModel, task: TaskRecord, before?: AppModel): PracticeAnswer;
export function practiceAnswers(source: PracticeSource): PracticeAnswers;
export function practiceAnswers(first: AppModel | PracticeSource, task?: TaskRecord, before?: AppModel): PracticeAnswer | PracticeAnswers {
  if (task) return ROLES[task.role](first as AppModel, task, before);
  const { paths, state } = first as PracticeSource;
  return async (request) => {
    const found = request.task ? state.task(request.task) : null;
    if (!found) return null;
    const model = await loadModel(found.copy ?? paths.live);
    const made = ROLES[found.role](model, found, found.change ? await loadModel(paths.live) : undefined);
    return {
      files: made.files,
      ...(made.modelOps.length ? { calls: made.modelOps.map((op) => ({ name: 'model_op', arguments: { ...op } })) } : {}),
      done: { ...made.done },
      ...(made.cannot ? { cannot: { ...made.cannot } } : {}),
    };
  };
}
