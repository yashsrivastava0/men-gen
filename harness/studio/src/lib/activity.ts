/** Pure logic of the bottom panel and the screen views: log rows in plain words, states, and the panel's height. */
import type { LogRow } from './api.ts';

export type Mark = 'ok' | 'bad' | 'skipped' | 'info';
export interface Activity {
  time: string | undefined;
  mark: Mark;
  title: string;
  detail: string;
  /** how many times in a row the same thing happened */
  count: number;
  task: string | null;
}

/** The kinds that are a step of the build. Model and tool calls stay in the Log. */
const STEPS = new Set(['publish', 'gate', 'check', 'trial', 'decision', 'user', 'error']);
export const isStep = (row: LogRow): boolean => STEPS.has(String(row.kind));

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const first = (...values: unknown[]): string => values.map(text).find(Boolean) ?? '';
const capital = (s: string): string => (s ? s[0]!.toUpperCase() + s.slice(1) : '');

/** "did not run" has its own mark: it is never shown as passed. */
export function markOf(result: unknown): Mark {
  if (result === 'did-not-run') return 'skipped';
  if (result === 'fail') return 'bad';
  if (result === 'pass' || result === 'ok') return 'ok';
  return 'info';
}

const outcome = (mark: Mark, ok: string, bad: string, skipped: string, info = ok): string => ({ ok, bad, skipped, info })[mark];

function titleOf(row: LogRow, mark: Mark): string {
  const what = first(row.what, row.step);
  switch (row.kind) {
    case 'publish':
      return row.version ? outcome(mark, `Published ${text(row.version)}`, `Publishing ${text(row.version)} failed`, 'Publishing did not run') : outcome(mark, 'Published', 'Publishing failed', 'Publishing did not run');
    case 'gate': {
      const of = what === 'change' ? ' for the change' : '';
      return outcome(mark, `Checks passed${of}`, `Checks did not pass${of}`, `Checks did not run${of}`);
    }
    case 'check':
      return outcome(mark, `${capital(what) || 'Check'} passed`, `${capital(what) || 'Check'} failed`, `${capital(what) || 'Check'} did not run`);
    case 'trial': {
      const name = capital(what) || 'Trial';
      return outcome(mark, `${name} passed`, `${name} failed`, `${name} did not run`);
    }
    case 'decision': {
      if (what === 'skeleton') return outcome(mark, 'Empty screens made', 'The empty screens could not be made', 'The empty screens were not made');
      const name = capital(what) || 'Decision';
      return outcome(mark, name, `${name}: failed`, `${name}: did not run`);
    }
    case 'user':
      return capital(what) || 'You';
    case 'error':
      return what ? `Something went wrong: ${what}` : 'Something went wrong';
    default:
      return capital(what) || capital(text(row.kind)) || 'Step';
  }
}

/** One log row in plain words. `tasks` gives the title of a task by its ID. */
export function activityRow(row: LogRow, tasks: ReadonlyMap<string, string> = new Map()): Activity {
  const mark = row.kind === 'error' ? 'bad' : markOf(row.result);
  const task = first(row.task, Array.isArray(row.tasks) ? row.tasks[0] : '');
  const checks = Array.isArray(row.checks) && mark !== 'ok' ? row.checks.join(', ') : '';
  const said = first(row.why, row.message, row.say, row.answer, row.text, checks, row.tool);
  const about = tasks.get(task) ?? '';
  return { time: row.ts, mark, title: titleOf(row, mark), detail: [about, said].filter(Boolean).join(': '), count: 1, task: task || null };
}

/** Joins the same step said again and again into one line with a count, at the latest time. */
export function condense(rows: Activity[]): Activity[] {
  const out: Activity[] = [];
  for (const row of rows) {
    const last = out.at(-1);
    if (last && last.title === row.title && last.detail === row.detail && last.mark === row.mark) out[out.length - 1] = { ...row, count: last.count + row.count };
    else out.push(row);
  }
  return out;
}

export const activity = (rows: LogRow[], tasks?: ReadonlyMap<string, string>): Activity[] => condense(rows.filter(isStep).map((row) => activityRow(row, tasks)));

/** Failed and did-not-run steps, each thing once (with how often), newest first. */
export function troubles(rows: LogRow[], tasks?: ReadonlyMap<string, string>): Activity[] {
  const seen = new Map<string, Activity>();
  const sorted = [...rows].sort((a, b) => String(a.ts).localeCompare(String(b.ts)) || Number(a.seq ?? 0) - Number(b.seq ?? 0));
  for (const row of sorted) {
    const next = activityRow(row, tasks);
    if (next.mark === 'ok') continue;
    const key = `${next.mark}|${next.title}|${next.detail}`;
    const count = (seen.get(key)?.count ?? 0) + 1;
    seen.delete(key); // so that the order is by the latest time
    seen.set(key, { ...next, count });
  }
  return [...seen.values()].reverse();
}

/** One line of the log as it stands: time, kind, result, and the rest. */
export function logLine(row: LogRow): { time: string; kind: string; result: string; rest: string } {
  const { ts, kind, result, build: _build, phase: _phase, seq: _seq, ...rest } = row;
  return { time: String(ts ?? '').slice(11, 19), kind: kind ?? '', result: result ?? '', rest: JSON.stringify(rest) };
}

export const RESULT_WORDS: Record<string, string> = { pass: 'passed', fail: 'failed', ok: 'ok', 'did-not-run': 'did not run' };

/** The words for a checklist row (CoverageState). Anything not proven is never called passed. */
export const CHECK_WORDS: Record<string, [string, Mark]> = {
  passed: ['passed', 'ok'],
  failed: ['failed', 'bad'],
  blocked: ['blocked', 'bad'],
  waiting: ['waiting', 'info'],
  'not-run': ['not run', 'skipped'],
  stale: ['old result', 'skipped'],
  unsteady: ['unsteady', 'skipped'],
};

export const MIN_PANEL = 120;
/** The bottom panel takes at least 120px and at most 60% of the window. */
export function clampHeight(height: number, windowHeight: number): number {
  const max = Math.max(MIN_PANEL, Math.round(windowHeight * 0.6));
  return Math.min(max, Math.max(MIN_PANEL, Math.round(height)));
}

export type TileMark = 'done' | 'working' | 'waiting' | 'hole' | 'you' | 'blocked';
export function tileMark(state: string): TileMark {
  if (state === 'done') return 'done';
  if (state === 'placeholder') return 'hole';
  if (state === 'needs you') return 'you';
  if (state === 'blocked') return 'blocked';
  if (state === 'waiting') return 'waiting';
  return 'working'; // writing tests, building, checking, publishing
}

/** Screens by group, in the order they come. */
export function byGroup<T extends { group: string }>(tiles: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const tile of tiles) groups.set(tile.group, [...(groups.get(tile.group) ?? []), tile]);
  return [...groups];
}
