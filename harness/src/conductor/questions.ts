/** Questions for the user. An ID is stable, so the same question is never asked twice. */
import type { QuestionRecord, StateStore } from '../contracts/index.ts';
import type { Ask } from './decide/view.ts';

export async function ask(state: StateStore, a: Ask, now: string): Promise<void> {
  if (state.questions().some((q) => q.id === a.id)) return;
  const q: QuestionRecord = { id: a.id, task: a.task ?? null, text: a.text, options: a.options, answer: null, asked: now, answered: null };
  await state.saveQuestion(q);
  state.emit('question.asked', { id: q.id, text: q.text, options: q.options }, a.task ? { task: a.task } : undefined);
}

/** The first answer counts: a double click acts once. */
export async function answer(state: StateStore, id: string, text: string, now: string): Promise<QuestionRecord | null> {
  const q = state.questions().find((x) => x.id === id);
  if (!q || q.answer !== null) return null;
  const saved = { ...q, answer: text, answered: now };
  await state.saveQuestion(saved);
  state.emit('question.answered', { id, answer: text }, q.task ? { task: q.task } : undefined);
  return saved;
}
