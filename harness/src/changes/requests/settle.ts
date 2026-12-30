/** Turns the end of a fixer task into one answer for each request (design 4.11, step 8). */
import type { DoneNotes, RequestRecord, SharedNote, TaskRecord } from '../../contracts/index.ts';
import type { Wanted } from './batch.ts';

export interface ItemAnswer { key: string; ok: boolean; say: string }

/** Reads the fixer's lines "<key>: use …" and "<key>: not done, …". Without a line the summary is the answer. */
export function answersFrom(wanted: Wanted[], notes: DoneNotes | null): ItemAnswer[] {
  const lines = [...(notes?.decisions ?? []), ...(notes?.assumptions ?? []), ...(notes?.questions ?? [])];
  return wanted.map((w) => {
    const mine = lines.find((l) => [w.key, w.name.toLowerCase()].some((k) => l.toLowerCase().trimStart().startsWith(`${k}:`)));
    if (!mine) return { key: w.key, ok: true, say: notes?.summary ?? `${w.name} is ready.` };
    const rest = mine.trimStart().slice(mine.toLowerCase().trimStart().startsWith(`${w.key}:`) ? w.key.length + 1 : w.name.length + 1).trim();
    const failed = /^(not done|dropped|refused)\b[\s,:-]*/i.exec(rest);
    return failed ? { key: w.key, ok: false, say: rest.slice(failed[0].length) || 'it could not be made to work' } : { key: w.key, ok: true, say: rest.replace(/^use:?\s+/i, '') };
  });
}

export function noteFor(task: TaskRecord, notes: DoneNotes | null, answers: ItemAnswer[], requests: RequestRecord[], revision: number, commit: string, at: string): SharedNote {
  const good = answers.filter((a) => a.ok);
  return {
    kind: 'shared_note', revision, change: task.id, commit, area: task.brief.by_code ? 'model' : task.area === 'look' ? 'look' : 'behaviour',
    files: task.files.map((f) => f.path), what: notes?.summary || task.title,
    replaces: good.length ? `Do not build your own for: ${good.map((a) => a.key.split(':').slice(1).join(':')).join(', ')}.` : '',
    how: good.map((a) => a.say).join(' | '),
    requests: [...new Set(requests.map((r) => r.screen).filter((s): s is string => !!s))], at,
  };
}

export const useInstead = (what: string): string => `Go on with what exists for "${what}" and name it in done.`;
