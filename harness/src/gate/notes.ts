/** The note of a shared change: what other workers are told once it is recorded (design 4.11). */
import type { SharedNote, TaskRecord } from '../contracts/index.ts';
import type { GateDeps } from './types.ts';
import { changesModel } from './kinds.ts';

export function sharedNote(d: GateDeps, task: TaskRecord, revision: number): SharedNote {
  const said = task.outcome?.notes ?? null;
  const text = (key: string): string => (typeof task.brief[key] === 'string' ? (task.brief[key] as string) : '');
  const files = task.files.map((f) => f.path);
  const look = files.some((f) => f.startsWith('frontend/'));
  return {
    kind: task.change ? 'user_wish' : 'shared_note', revision, change: task.change ?? task.id,
    commit: '', // a commit cannot hold its own hash; the record in revisions.jsonl has it
    area: changesModel(task) ? 'model' : task.change ? 'app' : look ? 'look' : 'behaviour', files,
    what: text('what') || said?.summary || task.title, replaces: text('replaces'), how: text('how') || (said?.decisions ?? []).join(' '),
    requests: [...new Set(d.state.requests().filter((r) => r.status === 'working' && r.screen).map((r) => r.screen!))],
    at: d.clock.now().toISOString(),
  };
}
