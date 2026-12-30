/** The backend worker: a note in its own folder. It moves nothing onto the database; the handlers already use the store contract. */
import type { AppModel, TaskRecord } from '../../contracts/index.ts';
import { file, q, sorted } from './text.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function backend(model: AppModel, task: TaskRecord): PracticeAnswer {
  const area = task.area ?? 'app';
  const names = sorted(model.calls).filter(([, call]) => call.area === area).map(([name]) => name);
  return answer([{
    path: `backend/${area}/index.ts`,
    content: file([
      `/** ${area}: its calls use the store contract, so they have no code of their own for the database. */`,
      `export const calls: readonly string[] = [${names.map(q).join(', ')}];`,
    ]),
  }], `The calls of ${area} are listed; a practice build writes no database code.`);
}
