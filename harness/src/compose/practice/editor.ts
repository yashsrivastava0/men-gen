/** The editor. A practice model cannot read a wish: it changes a text the wish gives word for word, and else says so. */
import type { AppModel, ModelOp, TaskRecord } from '../../contracts/index.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function editor(model: AppModel, task: TaskRecord): PracticeAnswer {
  const given = Array.isArray(task.brief['ops']) ? (task.brief['ops'] as ModelOp[]) : [];
  if (given.length) return answer([], `${given.length} change${given.length === 1 ? '' : 's'} of the app model as the brief says.`, {}, given);
  const wish = typeof task.brief['wish'] === 'string' ? task.brief['wish'] : task.title;
  const said = /["“'‘]([^"”'’]+)["”'’]\s*(?:to|into|->|→|should be|becomes)\s*["“'‘]([^"”'’]+)["”'’]/i.exec(wish);
  const language = model.app.languages[0] ?? 'en';
  const key = said && Object.keys(model.words[language] ?? {}).sort().find((k) => model.words[language]![k]!.text === said[1]);
  if (said && key) {
    return answer([], `“${said[1]!}” is “${said[2]!}” now.`, {}, [{ op: 'word.set_text', key, language, text: said[2]!, why: 'the user asked for these words' }]);
  }
  return answer([], 'Nothing was changed: a practice model cannot understand this wish.', {
    questions: ['Write the wish as: change "old words" to "new words". Everything else needs a real model.'],
  });
}
