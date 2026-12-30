/** The shared fixers. Look: a component that was asked for and is in the model by now. Behaviour: the calls of the model. */
import type { AppModel, TaskRecord } from '../../contracts/index.ts';
import { filesAt } from './again.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function sharedFixer(model: AppModel, task: TaskRecord): PracticeAnswer {
  const wanted = JSON.stringify(task.brief);
  const named = (names: string[]): string[] => names.filter((name) => new RegExp(`\\b${name}\\b`).test(wanted)).sort();
  const lease = task.area === 'look'
    ? named(Object.keys(model.components)).map((name) => `frontend/kit/${name}.tsx`)
    : named(Object.keys(model.calls)).map((name) => `shared/calls/${model.calls[name]!.area}/${name}.ts`);
  const files = filesAt(model, lease);
  return answer(files, files.length ? `Made again from the app model: ${files.map((f) => f.path.split('/').at(-1)).join(', ')}.` : 'No shared file was changed.', {
    questions: files.length ? [] : ['The request names no component or call of the app model; a practice model cannot answer it.'],
  });
}
