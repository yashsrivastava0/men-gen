/** What one practice worker hands in. `src/models/practice` plays it: read, write the files, check, done. */
import type { AppModel, DoneNotes, ModelOp, TaskRecord } from '../../contracts/index.ts';

export interface PracticeFile { path: string; content: string }

export interface PracticeAnswer {
  files: PracticeFile[];
  modelOps: ModelOp[];
  done: DoneNotes;
  say: string;
  /** a reviewer's `done`: one for each question it was asked */
  verdicts?: { question: string; answer: 'not_seen'; note: string }[];
  /** what this practice worker honestly cannot make; a run of it ends with `cannot` and writes nothing */
  cannot?: { reason: 'blocked_by_fault'; explanation: string; tried: string };
}

export type PracticeRole = (model: AppModel, task: TaskRecord) => PracticeAnswer;

/** Handover notes with only what the role has to say. */
export function notes(summary: string, more: Partial<DoneNotes> = {}): DoneNotes {
  return { summary, decisions: [], assumptions: [], exceptions: [], states: {}, questions: [], ...more };
}

export function answer(files: PracticeFile[], summary: string, more: Partial<DoneNotes> = {}, modelOps: ModelOp[] = []): PracticeAnswer {
  return { files, modelOps, done: notes(summary, more), say: summary };
}
