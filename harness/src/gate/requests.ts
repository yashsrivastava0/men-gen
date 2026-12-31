/** A shared fixer answers several requests in one copy: one commit for each, and the failing one is left out (design 4.11 step 4, decision A13). */
import type { DoneNotes, ModelOp, Problem, RecordedFile, TaskRecord } from '../contracts/index.ts';

interface Wanted { key: string; kind: string; name: string; requests: string[] }
/** What one wanted item made: its own files and operations. */
export interface Change { key: string; name: string; requests: string[]; files: RecordedFile[]; ops: ModelOp[] }

const FOLDER: Record<string, string> = { component: 'frontend/kit/', call: 'shared/calls/' };
const plain = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Told by its name; a file that no name claims belongs to all of them. */
export function changesOf(task: TaskRecord): Change[] {
  if (task.role !== 'shared-fixer' || !Array.isArray(task.brief.wanted)) return [];
  return (task.brief.wanted as Wanted[]).flatMap((w) => {
    const folder = FOLDER[w.kind];
    if (!folder) return [];
    const named = (part: string | undefined): boolean => plain(part?.split('.')[0] ?? '') === plain(w.name);
    const files = task.files.filter((f) => {
      const inside = f.path.startsWith(folder) ? f.path.slice(folder.length).split('/') : [];
      return named(inside.at(-1)) || (w.kind === 'component' && named(inside[0]));
    });
    const ops = task.model_ops.filter((o) => o.op.startsWith(`${w.kind}.`) && plain(String(o.name)) === plain(w.name));
    return files.length || ops.length ? [{ key: w.key, name: w.name, requests: w.requests, files, ops }] : [];
  });
}

/**
 * The task without the requests these problems are about, with the lines `settle` reads ("<key>: not done, <why>").
 * Null when a problem is about something else, or when no request would be left: then the whole task answers for it.
 */
export function withoutFailing(task: TaskRecord, problems: Problem[]): TaskRecord | null {
  const changes = changesOf(task);
  const failing = new Map<Change, string>();
  for (const p of problems) {
    const text = `${p.check} ${p.symbol ?? ''} ${p.message}`;
    const owners = p.file
      ? changes.filter((c) => c.files.some((f) => f.path === p.file))
      : changes.filter((c) => new RegExp(`\\b${c.name.replace(/\W/g, '')}\\b`).test(text));
    if (!owners.length) return null;
    for (const c of owners) if (!failing.has(c)) failing.set(c, p.message.split('\n')[0]!.slice(0, 200));
  }
  if (!failing.size || failing.size >= changes.length) return null;

  const gone = [...failing.keys()];
  const lines = [...failing].map(([c, why]) => `${c.key}: not done, ${why}`);
  const notes: DoneNotes = task.outcome?.notes ?? { summary: task.title, decisions: [], assumptions: [], exceptions: [], states: {}, questions: [] };
  // the fixer's own "use …" lines for these would be read first, so they go
  const others = (list: string[]): string[] => list.filter((l) => !gone.some((c) => [c.key, c.name.toLowerCase()].some((k) => l.toLowerCase().trimStart().startsWith(`${k}:`))));
  return {
    ...task,
    files: task.files.filter((f) => !gone.some((c) => c.files.includes(f))),
    model_ops: task.model_ops.filter((o) => !gone.some((c) => c.ops.includes(o))),
    outcome: {
      kind: 'done', say: task.outcome?.say ?? task.title, commit: null,
      notes: { ...notes, decisions: [...others(notes.decisions), ...lines], assumptions: others(notes.assumptions), questions: others(notes.questions) },
    },
    brief: { ...task.brief, dropped: [...dropped(task), ...lines], whole: task.brief.whole ?? { files: task.files, model_ops: task.model_ops, outcome: task.outcome } },
  };
}

/** The record as the fixer handed it in: what a try that was not published after all goes back to. */
export function restored(task: TaskRecord): TaskRecord {
  const { whole, dropped: _, ...brief } = task.brief;
  return whole ? { ...task, ...(whole as Pick<TaskRecord, 'files' | 'model_ops' | 'outcome'>), brief } : task;
}

/** What was left out of this task, for the answer the fixer gets. */
export const dropped = (task: TaskRecord): string[] => (Array.isArray(task.brief.dropped) ? (task.brief.dropped as string[]) : []);
