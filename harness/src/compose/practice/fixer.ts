/** The fixer: writes the practice file of the named paths again. That is the smallest honest repair without a real model. */
import type { AppModel, TaskRecord } from '../../contracts/index.ts';
import { filesAt } from './again.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function fixer(model: AppModel, task: TaskRecord): PracticeAnswer {
  const named = Array.isArray(task.brief['paths']) ? task.brief['paths'].filter((p): p is string => typeof p === 'string') : [];
  const lease = named.length ? named : (task.screen ? [task.screen] : task.screens).map((id) => `frontend/screens/${id}/`);
  const files = filesAt(model, lease);
  return answer(files, files.length ? `${files.length} file${files.length === 1 ? '' : 's'} of the fault written again from the app model.` : 'Nothing was changed.', {
    questions: files.length ? [] : ['A practice model can only write its own files again; the fault lies in another place.'],
  });
}
