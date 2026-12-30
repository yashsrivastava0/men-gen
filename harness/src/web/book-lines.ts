/** Which lines of the book were proven, failed or not run (design 7.11, 7.22). A line with no result is never proven. */
import type { AppModelStore, BuildPaths, CheckService, VerificationRecord } from '../contracts/index.ts';
import { messageOf } from '../core/index.ts';
import { coverage } from './coverage.ts';

export type ChecklistRow = ReturnType<CheckService['checklist']>[number];
export type LineState = 'proven' | 'failed' | 'unsteady' | 'old' | 'not_run';
export interface Count { total: number; proven: number; failed: number; unsteady: number; old: number; not_run: number }
export interface BookReport extends Count {
  /** false: the list of the book's lines could not be made, so nothing here was counted */
  listed: boolean;
  why: string;
  lines: { item: string; screen: string | null; text: string; state: LineState }[];
  /** modes, parts, buttons, failures, jumps and moments: the other rows of the checklist */
  other: Count;
}

/** What the book writes as a line: a test line of a screen, or a "done when" line of a journey. */
const LINE_KINDS = new Set(['test line', 'journey line']);
const zero = (): Count => ({ total: 0, proven: 0, failed: 0, unsteady: 0, old: 0, not_run: 0 });

/** Every check counts with its newest result; one that is old, failed, unsteady or did not run keeps the line unproven. */
function states(records: VerificationRecord[]): Map<string, LineState> {
  const found = new Map<string, string[]>();
  for (const r of coverage(records.map((v) => ({ ...v, item: `${v.item}\n${v.check}` })))) {
    const item = r.item.slice(0, r.item.indexOf('\n'));
    found.set(item, [...(found.get(item) ?? []), r.state]);
  }
  return new Map([...found].map(([item, all]) => [item, all.includes('stale') ? 'old' : all.includes('failed') ? 'failed'
    : all.includes('unsteady') ? 'unsteady' : all.every((s) => s === 'passed') ? 'proven' : 'not_run']));
}

export function bookReport(rows: ChecklistRow[] | null, records: VerificationRecord[], why = ''): BookReport {
  if (!rows) return { ...zero(), listed: false, why: why || 'the list of the book’s lines was not made here', lines: [], other: zero() };
  const by = states(records);
  const book = zero();
  const other = zero();
  const lines: BookReport['lines'] = [];
  for (const row of rows) {
    const state = by.get(row.item) ?? 'not_run';
    const line = LINE_KINDS.has(row.kind);
    const count = line ? book : other;
    count.total += 1;
    count[state] += 1;
    if (line) lines.push({ item: row.item, screen: row.screen, text: row.text, state });
  }
  return { ...book, listed: true, why: '', lines, other };
}

/** The rows of `checks.checklist()` for the published app. `rows` is null when they cannot be made, with the reason. */
export async function checklistRows(o: { paths: BuildPaths; checks?: Pick<CheckService, 'checklist'> | undefined; models?: Pick<AppModelStore, 'load'> | undefined }): Promise<{ rows: ChecklistRow[] | null; why: string }> {
  if (!o.checks || !o.models) return { rows: null, why: 'this page was started without the checks' };
  try {
    const model = await o.models.load(o.paths.live);
    // a line a later wish replaced is history, not something the app still has to do
    const replaced = new Set(Object.values(model.screens).flatMap((s) => Object.entries(s.tests).filter(([, t]) => t.replaced_by).map(([key]) => `${s.id}\n${key}`)));
    const isReplaced = (r: ChecklistRow) => r.kind === 'test line' && (replaced.has(`${r.screen}\n${r.item}`) || replaced.has(`${r.screen}\n${r.item.slice((r.screen?.length ?? 0) + 1)}`));
    return { rows: o.checks.checklist(model).filter((r) => !isReplaced(r)), why: '' };
  } catch (error) {
    return { rows: null, why: `the app model could not be read: ${messageOf(error).split('\n')[0]}` };
  }
}
