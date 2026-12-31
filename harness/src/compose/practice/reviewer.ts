/** The reviewer. A practice model has no eyes, so it says so: only what the sheet itself proves is answered. */
import type { AppModel, TaskRecord } from '../../contracts/index.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function reviewer(model: AppModel, task: TaskRecord): PracticeAnswer {
  const screens = task.screen ? [task.screen] : task.screens;
  const asked = Array.isArray(task.brief['questions']) ? task.brief['questions'].map((one) => textOf(one)) : [];
  const about = screens.map((id) => model.screens[id]?.title || id).join(', ') || 'the app';
  const made = answer([], `Practice review of ${about}: nobody looked at the pictures.`, {
    decisions: asked.map((question) => `${question}: not judged, a practice model cannot see.`),
    questions: ['A person or a real model has to look at these screens before they count as reviewed.'],
  });
  // the reviewer's `done` asks for one verdict for each question (tools/lib/review-questions: nine unless the task brings its own)
  const wanted = asked.length ? asked : Array.from({ length: 9 }, (_, i) => String(i + 1));
  const done = { ...made.done, verdicts: wanted.map((question) => ({ question, answer: 'not_seen', note: 'A practice model cannot see.' })) };
  return { ...made, done };
}

const textOf = (one: unknown): string => (typeof one === 'string' ? one : typeof one === 'object' && one !== null
  ? String((one as Record<string, unknown>)['id'] ?? (one as Record<string, unknown>)['text'] ?? JSON.stringify(one)) : String(one));
