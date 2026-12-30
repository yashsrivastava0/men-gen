/** The honest preview report (design 7.22): made by code from the records. No model says what works. */
import type { Conductor, CoverageState, HarnessConfig, StateStore, VerificationRecord } from '../contracts/index.ts';
import { redactDeep } from '../core/index.ts';

export interface HonestReport {
  name: string;
  version: string;
  stand_in: boolean;
  practice: boolean;
  screens: { total: number; done: number; placeholders: { screen: string; title: string; why: string; task: string | null }[]; degraded: string[] };
  tests: Record<'passed' | 'failed' | 'unsteady' | 'blocked' | 'stale' | 'not_run', number>;
  not_checked: string[];
  never_on_a_phone: boolean;
  side_by_side: { screen: string; note: string; weight: string }[];
  faults: { screen: string | null; message: string; attempts: number }[];
  assumed: string[];
  exceptions: string[];
  open_questions: string[];
  gaps: string[];
  faked: string[];
  minimum: { share: number | null; reached: boolean | null };
}

/** The newest result of each item. Older code than the screen's newest result means the result is old. */
export function coverage(all: VerificationRecord[]): (VerificationRecord & { state: CoverageState })[] {
  const newest = new Map<string, VerificationRecord>();
  const print = new Map<string, { at: string; fingerprint: string }>();
  for (const v of all) {
    const before = newest.get(v.item);
    if (!before || v.at >= before.at) newest.set(v.item, v);
    const key = v.screen ?? '';
    if (key && (!print.has(key) || v.at >= print.get(key)!.at)) print.set(key, v);
  }
  return [...newest.values()].map((v) => {
    const old = v.screen !== null && print.get(v.screen)?.fingerprint !== v.fingerprint;
    const state: CoverageState = v.verdict === 'did-not-run' ? 'blocked' : old ? 'stale' : v.unsteady ? 'unsteady' : v.verdict === 'pass' ? 'passed' : 'failed';
    return { ...v, state };
  });
}

export function honestReport(o: { conductor: Pick<Conductor, 'snapshot'>; state: Pick<StateStore, 'verifications' | 'findings' | 'faults' | 'tasks'>; config: HarnessConfig }): HonestReport {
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
  return redactDeep<HonestReport>({
    name: s.build.name,
    version: s.build.app_version,
    stand_in: s.honest.stand_in,
    practice: !o.config.live,
    screens: {
      total: s.tiles.length,
      done: s.tiles.filter((t) => t.state === 'done').length,
      placeholders: wanted.map((screen) => {
        const task = tasks.findLast((t) => t.screen === screen && (t.status === 'placeholder' || t.outcome?.kind === 'placeholder'));
        return { screen, title: titleOf.get(screen) ?? screen, why: task?.outcome?.say ?? 'It is not built yet.', task: task?.id ?? null };
      }),
      degraded: s.honest.degraded,
    },
    tests,
    not_checked: ['how motion feels', 'vibration', 'the real keyboard', 'how iPhone and Android differ from the browser'],
    never_on_a_phone: s.honest.never_on_a_phone,
    side_by_side: o.state.findings().filter((f) => f.status === 'open').map((f) => ({ screen: f.screen, note: f.note, weight: f.weight })),
    faults: o.state.faults().filter((f) => f.status === 'open' || f.status === 'unfixed').map((f) => ({ screen: f.screen, message: f.message, attempts: f.attempts })),
    assumed: [...new Set(notes.flatMap((n) => n.assumptions))],
    exceptions: notes.flatMap((n) => n.exceptions.map((e) => e.rule)),
    open_questions: [...new Set([...s.questions.filter((q) => q.answer === null).map((q) => q.text), ...notes.flatMap((n) => n.questions)])],
    gaps: s.honest.gaps.filter((gap) => !shown.some((text) => text && gap.includes(text))), // each thing is said once
    faked: ['sign-in codes', 'payment', 'push messages', 'email'],
    minimum: { share, reached: share === null ? null : sum > 0 && tests.passed / sum >= share },
  });
}

export function reportText(r: HonestReport): string {
  const line = (name: string, text: string) => `${name.padEnd(13)}${text.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')}`;
  const list = (name: string, items: string[]) => items.map((item, i) => line(i === 0 ? name : '', item));
  return [
    `${r.name}, preview ${r.version}`,
    ...(r.practice ? [line('Practice', 'made by a scripted model: no real AI, no cost')] : []),
    ...(r.stand_in ? [line('Book', 'a STAND-IN book, not an approved one')] : []),
    ...(r.minimum.reached === false ? [line('Attention', `fewer checks passed than your minimum of ${Math.round((r.minimum.share ?? 0) * 100)}%`)] : []),
    line('Screens', `${r.screens.total}: ${r.screens.done} done, ${r.screens.placeholders.length} placeholder`),
    ...list('Placeholder', r.screens.placeholders.map((p) => `${p.screen} ${p.title}: ${p.why}`)),
    ...list('Degraded', r.screens.degraded),
    line('Checks', `passed ${r.tests.passed}   failed ${r.tests.failed}   unsteady ${r.tests.unsteady}   blocked ${r.tests.blocked}   old ${r.tests.stale}   not run ${r.tests.not_run}`),
    line('Not checked', r.not_checked.join(', ')),
    line('Phone', r.never_on_a_phone ? 'never run on a phone' : 'has run on a phone'),
    ...list('Side by side', r.side_by_side.map((f) => `${f.screen}: ${f.note}`)),
    ...list('Not fixed', r.faults.map((f) => `${f.screen ? `${f.screen}: ` : ''}${f.message} (${f.attempts} tries)`)),
    ...list('Assumed', r.assumed),
    ...list('Exceptions', r.exceptions),
    ...list('Your call', r.open_questions),
    ...list('Book gaps', r.gaps),
    line('Imitated', r.faked.join(', ')),
    ...(r.minimum.share === null ? [line('Your minimum', 'not set yet (tests.min_pass_share)')] : []),
  ].join('\n');
}
