/**
 * The editor. A practice model cannot read a wish: it changes a text the wish gives word for word, and else says so.
 * What the change already did to the app model it can carry into the code: the calls and demo rows first, then the screens.
 */
import type { AppModel, ImpactReport, ModelOp, TaskRecord } from '../../contracts/index.ts';
import { handlerOf } from './calls.ts';
import { data } from './data.ts';
import { screen } from './screen.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function editor(model: AppModel, task: TaskRecord): PracticeAnswer {
  const given = Array.isArray(task.brief['ops']) ? (task.brief['ops'] as ModelOp[]) : [];
  if (given.length) return answer([], `${given.length} change${given.length === 1 ? '' : 's'} of the app model as the brief says.`, {}, given);
  if (task.brief['stage'] === 'screens') return screen(model, task); // the change is in the model: write the screens from it
  if (task.brief['stage'] === 'shape' && (task.brief['operations'] as unknown[] | undefined)?.length) return shared(model, task);
  const wish = typeof task.brief['wish'] === 'string' ? task.brief['wish'] : task.title;
  const said = /["“'‘]([^"”'’]+)["”'’]\s*(?:to|into|->|→|should be|becomes)\s*["“'‘]([^"”'’]+)["”'’]/i.exec(wish);
  const language = model.app.languages[0] ?? 'en';
  const key = said && Object.keys(model.words[language] ?? {}).sort().find((k) => model.words[language]![k]!.text === said[1]);
  if (said && key) {
    return answer([], `“${said[1]!}” is “${said[2]!}” now.`, {}, [{ op: 'word.set_text', key, text: said[2]!, why: 'the user asked for these words' }]);
  }
  return answer([], 'Nothing was changed: a practice model cannot understand this wish.', {
    questions: ['Write the wish as: change "old words" to "new words". Everything else needs a real model.'],
  });
}

/** The shared parts of operations that are applied already: a call that changed answers as the model now says. */
function shared(model: AppModel, task: TaskRecord): PracticeAnswer {
  const impact = task.brief['impact'] as ImpactReport | null | undefined;
  const handlers = (impact?.calls ?? []).filter((name) => model.calls[name]).map((name) => {
    const made = handlerOf(model, name, model.calls[name]!);
    return { path: `shared/calls/${made.area}/${name}.ts`, content: made.content };
  });
  const rows = impact?.shape_changed ? data(model).files : []; // the copies in the full set carry the same fields
  return answer([...handlers, ...rows], handlers.length ? `${handlers.map((f) => f.path).join(', ')} follow the app model.` : 'No shared part has to change.');
}
