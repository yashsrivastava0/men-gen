/** The phase 0 report in the terminal, in the order of design 2.4: blockers, questions, warnings, not built, guessed, cost. */
import type { IntakeItem, IntakeReport } from '../contracts/index.ts';
import { money } from './context.ts';
import { plain } from './live-lines.ts';

const row = (item: IntakeItem): string[] => [
  `  ${item.id}${item.verdict === 'did-not-run' ? ' (did not run)' : ''}  ${plain(item.say)}${item.count && item.count > 1 ? ` (${item.count})` : ''}`,
  ...(item.do ? [`      What to do: ${plain(item.do)}`] : []),
  ...(item.places ?? []).slice(0, 5).map((place) => `      at ${plain(place)}`),
];

export function intakeLines(report: IntakeReport): string[] {
  const part = (title: string, lines: string[]) => (lines.length ? ['', title, ...lines] : []);
  return [
    report.result === 'ready' ? 'Ready: this book can be built.' : 'Blocked: this book cannot be built yet.',
    ...part('Must be solved first', report.blockers.flatMap(row)),
    ...part('Questions', report.questions.map((q) => `  ${plain(q.say)}  ${q.options.map(plain).join(' / ')}`)),
    ...part('Good to know', report.warnings.flatMap(row)),
    ...part('Will not be built', report.not_built.map((line) => `  ${plain(line)}`)),
    ...part('Guessed', report.guessed.map((line) => `  ${plain(line)}`)),
    '',
    `Estimate (a guess): ${money(report.estimate.cost_micro_usd)}, ${report.estimate.minutes} minutes. ${plain(report.estimate.note)}`,
    // the list is long: the last line says the same as the first
    ...(report.result === 'ready' ? [] : ['', `Blocked: ${report.blockers.length === 1 ? 'one thing has' : `${report.blockers.length} things have`} to be solved first, listed above under "Must be solved first".`]),
  ];
}
