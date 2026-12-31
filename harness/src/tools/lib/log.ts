/** One line of logs/build.jsonl for each tool call (requirement 15): who, which screen, which try, what changed. No arguments, no file text. */
import type { BuildLogLine, TaskRecord, ToolResult } from '../../contracts/index.ts';
import type { Session } from './types.ts';

const FILES_MAX = 20;
const WHY_MAX = 200;

export interface Before { at: number; files: Map<string, string | null> }

const filesOf = (task: TaskRecord): Map<string, string | null> => new Map((task.files ?? []).map((f) => [f.path, f.sha256]));

export const beforeCall = (s: Session): Before => ({ at: s.deps.clock.ms(), files: filesOf(s.deps.state.task(s.taskId)) });

/** `did-not-run` is never written as ok: a check says its verdict, `done` and `look` say it at the start of their answer. */
function resultOf(name: string, r: ToolResult): BuildLogLine['result'] {
  if (r.error === 'not_run') return 'did-not-run';
  const said = r.details?.['verdict'] ?? new RegExp(`^${name}: (pass|fail|did-not-run)\\b`).exec(r.text)?.[1];
  if (said === 'pass' || said === 'fail' || said === 'did-not-run') return said;
  return r.error || (typeof r.details?.['code'] === 'number' && r.details['code'] !== 0) ? 'fail' : 'ok';
}

export function logCall(s: Session, name: string, before: Before, r: ToolResult): void {
  const task = s.deps.state.task(s.taskId);
  const after = filesOf(task);
  const files = [...new Set([...before.files.keys(), ...after.keys()])].filter((p) => before.files.get(p) !== after.get(p)).sort();
  const result = resultOf(name, r);
  const conversation = task.conversations?.at(-1);
  const { url, query } = r.details ?? {}; // what left this computer (web_fetch, web_search)
  s.deps.state.log({
    kind: 'tool', result, tool: name, task: task.id, role: task.role, ...(conversation ? { conversation } : {}),
    ...(task.screen ? { screen: task.screen } : task.screens?.length ? { screens: task.screens } : {}),
    try: (task.done_failures ?? 0) + 1, ms: Math.round(s.deps.clock.ms() - before.at),
    ...(files.length ? { files: files.slice(0, FILES_MAX), ...(files.length > FILES_MAX ? { more_files: files.length - FILES_MAX } : {}) } : {}),
    ...(url ? { url } : {}), ...(query ? { query } : {}),
    ...(r.error ? { errorKind: r.error } : {}),
    ...(result === 'ok' || result === 'pass' ? {} : { why: r.text.split('\n')[0]!.slice(0, WHY_MAX) }),
  });
}
