/**
 * A screen that opens and passes most of its own tests is published as it is: a real screen serves a person better than a
 * placeholder. What still fails stays open: it is named everywhere and taken up again in phase 5, and it never counts as
 * passed. The results decide, not the record: a test that passes later is off the list by itself.
 */
import type { OwnTests, Problem, RecordedFile, TaskRecord, VerificationRecord } from '../contracts/index.ts';
import { sha256 } from './hash.ts';
import { contains } from './paths.ts';

export interface OpenTests extends OwnTests { screen: string; title: string; faults: string[] }
/** `brief.open_tests`, written by the gate when it publishes such a screen. */
export interface LeftOpen extends OwnTests { faults: string[] }
export const leftOpen = (t: TaskRecord): LeftOpen | undefined => t.brief.open_tests as LeftOpen | undefined;

/** What a task has written, in one word: has the gate judged exactly this? */
export const workKey = (t: Pick<TaskRecord, 'files' | 'model_ops'>): string =>
  sha256(JSON.stringify([[...t.files].sort((a: RecordedFile, b: RecordedFile) => a.path.localeCompare(b.path)).map((f) => [f.path, f.action, f.sha256]), t.model_ops]));

/**
 * How a test went when it last ran. The gate writes one row for each book line a test stands for, and a line can be named
 * like a test (`SCR-010.start_packing`): a pass of another test on that line is no pass of this one. One ID can stand for
 * several tests (TC-05, once for each button): all of them must have passed in that run.
 */
function passedLast(results: VerificationRecord[], id: string): boolean {
  const own = results.filter((v) => v.check === id || (v.item === id && WHOLE.includes(v.check)));
  const last = own.at(-1);
  return !!last && own.filter((v) => v.at === last.at || (WHOLE.includes(last.check) && v.check === last.check && v.commit === last.commit)).every((v) => v.verdict === 'pass');
}
/** `check` of the rows of phase 5 and of a recheck (conductor/effects/verify.ts): there the item is the test. */
const WHOLE = ['whole-app', 'recheck'];

export function openTests(tasks: TaskRecord[], results: VerificationRecord[]): OpenTests[] {
  const newest = new Map<string, TaskRecord>();
  for (const t of tasks) if (t.screen && ['screen', 'example'].includes(t.kind) && t.change === null && t.status === 'done' && !t.brief.past) newest.set(t.screen, t);
  return [...newest].flatMap(([screen, t]) => {
    const left = leftOpen(t);
    if (!left) return [];
    const mine = results.filter((v) => v.screen === screen);
    if (mine.findLast((v) => v.check === 'gate.screen')?.verdict === 'pass') return [];
    const failed = left.failed.filter((f) => !passedLast(mine, f.id));
    return failed.length ? [{ ...left, failed, screen, title: t.title }] : [];
  });
}

/** The journeys through several screens that failed when they were last walked, a sentence each: no screen's own tests say so. */
export function brokenJourneys(journeys: Record<string, { name: string }>, results: VerificationRecord[]): string[] {
  return Object.entries(journeys).flatMap(([id, { name }]) => {
    const own = results.filter((v) => WHOLE.includes(v.check) && v.item.split('.')[0] === id && v.verdict !== 'did-not-run');
    const last = own.at(-1);
    const fails = last && own.some((v) => v.check === last.check && v.commit === last.commit && v.verdict === 'fail' && !v.unsteady);
    return fails ? [`The way “${name}” through the app did not reach its end when it was last tried`] : [];
  });
}

/** "Pickup works, but 1 of its 34 tests fails: …" */
export function openWords(o: Pick<OpenTests, 'title' | 'total' | 'failed'>): string {
  const n = o.failed.length;
  const short = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
  const names = o.failed.slice(0, 3).map((f) => {
    const why = f.expected || f.got ? `expected ${short(f.expected || 'something else', 80)}, got ${short(f.got || 'nothing', 80)}` : short(f.message.split('\n')[0]!, 120);
    return `“${short(f.title, 120)}”${why ? ` (${why})` : ''}`;
  });
  return `${o.title} works, but ${n} of its ${o.total} tests ${n === 1 ? 'fails' : 'fail'}: ${names.join('; ')}${n > 3 ? `; and ${n - 3} more` : ''}`;
}

/**
 * What the check of test files says to one worker: only of files in its own folders (the writer of a journey cannot change
 * the tests of a screen), and not again that a test is missing which was left out because nobody got it right.
 */
export const forItsTests = (task: Pick<TaskRecord, 'lease' | 'brief'>, problems: Problem[]): Problem[] => {
  const left = Array.isArray(task.brief?.['left_out']) ? (task.brief['left_out'] as string[]) : [];
  return problems.filter((p) => (!p.file || task.lease.some((l) => contains(l, p.file!))) && !(p.symbol && left.includes(p.symbol) && p.message.startsWith('No test names')));
};
