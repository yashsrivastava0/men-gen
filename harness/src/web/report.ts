/** The honest preview report (design 7.22): made by code from the records. No model says what works. */
import type { Conductor, CoverageState, HarnessConfig, StateStore, TaskRecord } from '../contracts/index.ts';
import { redactDeep } from '../core/index.ts';
import { bookReport, type BookReport, type ChecklistRow, type Count, type LineState } from './book-lines.ts';
import { coverage } from './coverage.ts';
import { builtWithout, currentFaults, firstSentence } from './plain.ts';

export { coverage } from './coverage.ts';

export interface HonestReport {
  name: string;
  version: string;
  /** screens, calls and journeys that no written test proves */
  unproven: string[];
  /** screens that work but fail tests of their own, a sentence each */
  failing: string[];
  stand_in: boolean;
  practice: boolean;
  screens: { total: number; done: number; placeholders: { screen: string; title: string; why: string; task: string | null }[]; degraded: string[] };
  tests: Record<'passed' | 'failed' | 'unsteady' | 'blocked' | 'stale' | 'not_run', number>;
  book: BookReport;
  not_checked: string[];
  never_on_a_phone: boolean;
  side_by_side: { screen: string; note: string; weight: string }[];
  /** `message` is for a person; `detail` is what the tool said */
  faults: { screen: string | null; message: string; detail: string; attempts: number }[];
  assumed: string[];
  exceptions: string[];
  open_questions: string[];
  gaps: string[];
  faked: string[];
  minimum: { share: number | null; reached: boolean | null };
}

export function honestReport(o: { conductor: Pick<Conductor, 'snapshot'>; state: Pick<StateStore, 'verifications' | 'findings' | 'faults' | 'tasks' | 'ledger'>; config: HarnessConfig; rows?: ChecklistRow[] | null; why?: string }): HonestReport {
  const s = o.conductor.snapshot();
  const rows = coverage(o.state.verifications());
  const count = (state: CoverageState) => rows.filter((r) => r.state === state).length;
  const tasks = o.state.tasks();
  const titleOf = new Map(s.tiles.map((t) => [t.screen, t.title]));
  const wanted = s.tiles.filter((t) => t.state === 'placeholder').map((t) => t.screen);
  const notes = tasks.flatMap((t) => (t.outcome?.notes ? [t.outcome.notes] : []));
  const shown = [...o.state.faults().map((f) => f.message), ...o.state.findings().map((f) => f.note), ...notes.flatMap((n) => [...n.assumptions, ...n.exceptions.map((e) => e.rule)])];
  const tests = { passed: count('passed'), failed: count('failed'), unsteady: count('unsteady'), blocked: count('blocked'), stale: count('stale'), not_run: s.honest.not_run };
  const sum = Object.values(tests).reduce((a, b) => a + b, 0);
  const share = o.config.settings.tests.min_pass_share;
  const book = bookReport(o.rows ?? null, o.state.verifications(), o.why);
  // the user's minimum is a share of the book's lines; a line nobody tested counts against it (design 7.22)
  const reached = book.listed && book.total > 0 ? book.proven / book.total : sum > 0 ? tests.passed / sum : 0;
  return redactDeep<HonestReport>({
    name: s.build.name,
    version: s.build.app_version,
    unproven: s.honest.unproven ?? [],
    failing: s.honest.failing ?? [],
    stand_in: s.honest.stand_in,
    // about the build, not about this process: one that cost money was made by real models, however the report is read
    practice: !o.config.live && !o.state.ledger?.spent(),
    screens: {
      total: s.tiles.length,
      done: s.tiles.filter((t) => t.state === 'done').length,
      placeholders: wanted.map((screen) => {
        const task = tasks.findLast((t) => t.screen === screen && (t.status === 'placeholder' || t.outcome?.kind === 'placeholder'));
        return { screen, title: titleOf.get(screen) ?? screen, why: firstSentence(task?.outcome?.say ?? 'It is not built yet.'), task: task?.id ?? null };
      }),
      degraded: builtWithout(tasks as TaskRecord[]),
    },
    tests,
    book,
    not_checked: ['how motion feels', 'vibration', 'the real keyboard', 'how iPhone and Android differ from the browser'],
    never_on_a_phone: s.honest.never_on_a_phone,
    side_by_side: o.state.findings().filter((f) => f.status === 'open').map((f) => ({ screen: f.screen, note: f.note, weight: f.weight })),
    faults: currentFaults(o.state.faults(), o.state.verifications(), new Set(wanted)),
    assumed: [...new Set(notes.flatMap((n) => n.assumptions))],
    exceptions: notes.flatMap((n) => n.exceptions.map((e) => e.rule)),
    open_questions: [...new Set([...s.questions.filter((q) => q.answer === null).map((q) => q.text), ...notes.flatMap((n) => n.questions)])],
    gaps: s.honest.gaps.filter((gap) => !shown.some((text) => text && gap.includes(text))), // each thing is said once
    faked: ['sign-in codes', 'payment', 'push messages', 'email'],
    minimum: { share, reached: share === null ? null : reached >= share },
  });
}

export function reportText(r: HonestReport): string {
  const line = (name: string, text: string) => `${name.padEnd(13)}${text.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')}`;
  const list = (name: string, items: string[]) => items.map((item, i) => line(i === 0 ? name : '', item));
  return [
    `${r.name}, preview ${r.version}`,
    ...(r.unproven?.length ? [`Not proven by tests: ${r.unproven.join(', ')}`] : []),
    ...(r.failing ?? []).map((text) => line('Not right yet', ` ${text}`)),
    ...(r.practice ? [line('Practice', 'made by a scripted model: no real AI, no cost')] : []),
    ...(r.stand_in ? [line('Book', 'a STAND-IN book, not an approved one')] : []),
    ...(r.minimum.reached === false ? [line('Attention', `fewer checks passed than your minimum of ${Math.round((r.minimum.share ?? 0) * 100)}%`)] : []),
    line('Screens', `${r.screens.total}: ${r.screens.done} done, ${r.screens.placeholders.length} placeholder`),
    ...list('Placeholder', r.screens.placeholders.map((p) => `${p.screen} ${p.title}: ${p.why}`)),
    ...list('Degraded', r.screens.degraded),
    line('Checks', `passed ${r.tests.passed}   failed ${r.tests.failed}   unsteady ${r.tests.unsteady}   blocked ${r.tests.blocked}   old ${r.tests.stale}   not run ${r.tests.not_run}`),
    ...bookText(r.book, line),
    line('Not checked', r.not_checked.join(', ')),
    line('Phone', r.never_on_a_phone ? 'never run on a phone' : 'has run on a phone'),
    ...list('Side by side', r.side_by_side.map((f) => `${f.screen}: ${f.note}`)),
    ...list('Not fixed', r.faults.map((f) => `${f.screen ? `${f.screen}: ` : ''}${f.message}${f.attempts ? ` (${f.attempts} ${f.attempts === 1 ? 'try' : 'tries'})` : ''}`)),
    ...list('Assumed', r.assumed),
    ...list('Exceptions', r.exceptions),
    ...list('Your call', r.open_questions),
    ...list('Book gaps', r.gaps),
    line('Imitated', r.faked.join(', ')),
    ...(r.minimum.share === null ? [line('Your minimum', 'not set yet (tests.min_pass_share)')] : []),
  ].join('\n');
}

const counts = (c: Count) => `proven ${c.proven}   failed ${c.failed}   not run ${c.not_run}${c.unsteady ? `   unsteady ${c.unsteady}` : ''}${c.old ? `   old ${c.old}` : ''}`;

/** The numbers, then which lines: a failed one with its words, the others by their IDs. */
function bookText(book: BookReport, line: (name: string, text: string) => string): string[] {
  if (!book.listed) return [line('Book lines', `not counted: ${book.why}. No line is proven by this report.`)];
  const ids = (state: LineState, name: string) => {
    const rows: string[] = [];
    for (const { item } of book.lines.filter((l) => l.state === state)) {
      const last = rows.at(-1);
      if (last === undefined || last.length + item.length > 90) rows.push(item);
      else rows[rows.length - 1] = `${last}, ${item}`;
    }
    return rows.map((text, i) => line(i === 0 ? name : '', text));
  };
  return [
    line('Book lines', `${counts(book)}   (of ${book.total} lines the book writes)`),
    ...(book.other.total ? [line('Book parts', `${counts(book.other)}   (of ${book.other.total}: states, parts, buttons, failures, jumps, moments)`)] : []),
    ...ids('proven', 'Proven'),
    ...book.lines.filter((l) => l.state === 'failed').map((l, i) => line(i === 0 ? 'Failed' : '', `${l.item}: ${l.text.slice(0, 140)}`)),
    ...ids('unsteady', 'Unsteady'),
    ...ids('old', 'Old result'),
    ...ids('not_run', 'Not run'),
  ];
}
