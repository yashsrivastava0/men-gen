/** The reviewer. A practice model has no eyes, so it says so: only what the sheet itself proves is answered. */
import type { AppModel, TaskRecord } from '../../contracts/index.ts';
import { questionsOf } from '../../tools/lib/review-questions.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function reviewer(model: AppModel, task: TaskRecord): PracticeAnswer {
  const screens = task.screen ? [task.screen] : task.screens;
  const asked = Array.isArray(task.brief['questions']) ? task.brief['questions'].map((one) => textOf(one)) : [];
  const about = screens.map((id) => model.screens[id]?.title || id).join(', ') || 'the app';
  const made = answer([], `Practice review of ${about}: nobody looked at the pictures.`, {
    decisions: asked.map((question) => `${question}: not judged, a practice model cannot see.`),
    questions: ['A person or a real model has to look at these screens before they count as reviewed.'],
  });
  // `done` wants one verdict for each question; `not_seen` is recorded as did-not-run
  return { ...made, verdicts: questionsOf(task).map((question) => ({ question, answer: 'not_seen' as const, note: 'a practice model cannot see' })) };
}

const textOf = (one: unknown): string => (typeof one === 'string' ? one : typeof one === 'object' && one !== null
  ? String((one as Record<string, unknown>)['id'] ?? (one as Record<string, unknown>)['text'] ?? JSON.stringify(one)) : String(one));
