/** The report of phase 0: order, questions, estimate, readable text (design 2.4). */
import type { AppModel, IntakeItem, IntakeReport, JobName, ModelRecord, Settings } from '../contracts/index.ts';
import type { Book } from './book-schema.ts';

export function questionsFor(book: Book, answers: { country: string | null; currency: string | null }): IntakeReport['questions'] {
  const money = book.things.some((t) => t.fields.some((f) => f.type === 'money')) || book.operations.some((o) => [...o.ins, ...o.outs].some((v) => v.type === 'money'));
  const place = money || book.things.some((t) => t.fields.some((f) => f.type === 'phone_number')) || book.open_points.some((p) => !p.answer && /countr/i.test(p.question));
  const found: IntakeReport['questions'] = [];
  if (place && !answers.country) found.push({ id: 'country', say: 'Which country?', options: ['Germany', 'United States', 'India'] });
  if (money && !answers.currency) found.push({ id: 'currency', say: 'Which currency?', options: ['EUR', 'USD', 'INR'] });
  return found;
}

/** Typical tokens of one task of each job (read from the cache, written to it, answered), from one real 8-screen build. */
const TOKENS: Partial<Record<JobName, [read: number, write: number, answer: number]>> = {
  'art-director': [140_000, 35_000, 8_000], rules: [700_000, 90_000, 25_000], data: [200_000, 50_000, 15_000], kit: [1_500_000, 140_000, 30_000],
  example: [900_000, 90_000, 40_000], screen: [600_000, 60_000, 20_000], calls: [300_000, 40_000, 10_000], 'test-writer': [250_000, 40_000, 15_000],
  reviewer: [100_000, 30_000, 5_000], fixer: [300_000, 30_000, 8_000], 'fixer-try3': [200_000, 30_000, 8_000], 'shared-fixer': [600_000, 90_000, 15_000],
  'test-compare': [2_000, 6_000, 1_000],
};

/** What the first build will likely cost: typical tokens at the prices of the models chosen for each job (O3). */
export function estimate(model: AppModel | null, settings: Settings, models: Record<string, ModelRecord>): IntakeReport['estimate'] {
  const screens = model ? Object.keys(model.screens).length : 0;
  const areas = model ? new Set(Object.values(model.calls).map((c) => c.area)).size : 0;
  const examples = model?.examples.length ?? 0;
  const tasks: Partial<Record<JobName, number>> = {
    'art-director': 1, rules: 1, data: 1, kit: 1, example: examples, screen: screens - examples, calls: areas, 'test-writer': screens + areas,
    reviewer: Math.ceil(screens / 3), fixer: screens, 'fixer-try3': Math.ceil(screens / 2), 'shared-fixer': 1, 'test-compare': screens,
  };
  const cost = Object.entries(tasks).reduce((sum, [job, count]) => {
    const price = models?.[settings.jobs?.[job as JobName]?.model ?? '']?.price; // none in a test's bare config
    const [read, write, answer] = TOKENS[job as JobName]!;
    return price ? sum + count * (read * price.read + write * price.write_short + answer * price.output) / 1_000_000 : sum;
  }, 0);
  const minutes = Math.round(45 + (screens * 3 * 12) / Math.max(1, settings.workers.max));
  return {
    cost_micro_usd: screens ? Math.min(Math.round(cost), settings.budget.build) : 0, minutes: screens ? minutes : 0,
    note: `A rough guess for ${screens} screens, from the tokens of one real build at these models' prices: it can be half or double.`,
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
    `Estimate: about USD ${(r.estimate.cost_micro_usd / 1e6).toFixed(2)} and ${r.estimate.minutes} minutes. ${r.estimate.note}`, '',
  ].join('\n');
}
