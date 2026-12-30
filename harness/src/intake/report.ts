/** The report of phase 0: order, questions, estimate, readable text (design 2.4). */
import type { AppModel, IntakeItem, IntakeReport, Settings } from '../contracts/index.ts';
import type { Book } from './book-schema.ts';

export function questionsFor(book: Book, answers: { country: string | null; currency: string | null }): IntakeReport['questions'] {
  const money = book.things.some((t) => t.fields.some((f) => f.type === 'money')) || book.operations.some((o) => [...o.ins, ...o.outs].some((v) => v.type === 'money'));
  const place = money || book.things.some((t) => t.fields.some((f) => f.type === 'phone_number')) || book.open_points.some((p) => !p.answer && /countr/i.test(p.question));
  const found: IntakeReport['questions'] = [];
  if (place && !answers.country) found.push({ id: 'country', say: 'Which country?', options: ['Germany', 'United States', 'India'] });
  if (money && !answers.currency) found.push({ id: 'currency', say: 'Which currency?', options: ['EUR', 'USD', 'INR'] });
  return found;
}

/** A guess from the caps of config/settings.yaml: a third of each task's cap, never above the build budget. */
export function estimate(model: AppModel | null, settings: Settings): IntakeReport['estimate'] {
  const screens = model ? Object.keys(model.screens).length : 0;
  const areas = model ? new Set(Object.values(model.calls).map((c) => c.area)).size : 0;
  const cost = settings.task.cost_max;
  const once = cost['art-director'] + cost.rules + cost.data + cost.kit + cost.example * (model?.examples.length ?? 0) + cost.calls * areas;
  const each = cost.screen + cost['test-writer'] + cost.reviewer;
  const guess = Math.round((once + each * screens) / 3);
  const minutes = Math.round(45 + (screens * 3 * 12) / Math.max(1, settings.workers.max));
  return {
    cost_micro_usd: screens ? Math.min(guess, settings.budget.build) : 0, minutes: screens ? minutes : 0,
    note: `A guess, not measured: a third of the cost limit of each task for ${screens} screens and ${areas} call areas, never above the build budget.`,
  };
}

export function makeReport(items: IntakeItem[], rest: Pick<IntakeReport, 'questions' | 'not_built' | 'guessed' | 'estimate'>): IntakeReport {
  const failed = items.filter((i) => i.verdict !== 'pass');
  const blockers = failed.filter((i) => i.level === 'block');
  return {
    result: blockers.length ? 'blocked' : 'ready', blockers, questions: rest.questions, warnings: failed.filter((i) => i.level === 'warn'),
    info: [...failed.filter((i) => i.level === 'info'), ...items.filter((i) => i.verdict === 'pass')], not_built: rest.not_built,
    guessed: rest.guessed, estimate: rest.estimate,
  };
}

export function reportText(r: IntakeReport): string {
  const line = (i: IntakeItem) => [`  ${i.id}${i.count ? ` (${i.count})` : ''}: ${i.say}${i.verdict === 'did-not-run' ? ' [did not run]' : ''}`,
    ...(i.do ? [`      do: ${i.do}`] : []), ...(i.places ?? []).map((p) => `      - ${p}`)].join('\n');
  const part = (title: string, lines: string[]) => (lines.length ? [`${title}`, ...lines, ''] : []);
  return [
    r.result === 'ready' ? 'The build can start.' : 'The build cannot start.', '',
    ...part('Blockers', r.blockers.map(line)), ...part('Questions', r.questions.map((q) => `  ${q.say} ${q.options.join(' / ')}`)),
    ...part('Warnings', r.warnings.map(line)), ...part(`Not built (${r.not_built.length})`, r.not_built.map((t) => `  ${t}`)),
    ...part(`Guessed (${r.guessed.length})`, r.guessed.map((t) => `  ${t}`)),
    ...part('Info', r.info.map((i) => (i.verdict === 'pass' ? `  ${i.id}: ${i.say}` : line(i)))),
    `Estimate: about USD ${(r.estimate.cost_micro_usd / 1e6).toFixed(0)} and ${r.estimate.minutes} minutes. ${r.estimate.note}`, '',
  ].join('\n');
}
