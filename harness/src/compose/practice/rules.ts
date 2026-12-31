/** The rules worker: one function for each rule with a formula that can be read, the gate, and when a shared value ends (design 2.7). */
import type { AppModel } from '../../contracts/index.ts';
import { formulaRules, ruleFunction } from '../../generators/data/formulas.ts';
import { file, q, safe } from './text.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function rules(model: AppModel): PracticeAnswer {
  const counted = formulaRules(model);
  const name = (id: string): string => ruleFunction(id).toLowerCase().replace(/_(\w)/g, (_, c: string) => c.toUpperCase());
  const files = [
    {
      path: 'shared/rules/index.ts',
      content: file([
        '/** The rules of the app as plain functions, one file for each topic. */',
        counted.length ? "export * from './sums';" : null,
        "export { gate } from './gate';",
        "export { keep } from './state-keep';",
      ]),
    },
    {
      path: 'shared/rules/gate.ts',
      content: file([
        '/** Who may open which screen, beyond "signed in" and the role, which the runtime asks itself. null lets the person through. */',
        'export function gate(_route: string, _me: Record<string, unknown> | null, _shared: Record<string, unknown>): string | null {',
        '  return null;',
        '}',
      ]),
    },
    {
      path: 'shared/rules/state-keep.ts',
      content: file([
        '/** What is asked, and when. `event` is what just happened; `now` is the app clock. */',
        'export interface Asked { event: string; now: string; user: string | null; call?: string }',
        ...(endings(model).length ? [
          'const over = (value: never, field: string, now: string): boolean => {',
          '  const at = (value as Record<string, unknown>)[field];',
          "  return typeof at === 'string' && at <= now;",
          '};',
        ] : []),
        '/** shared value -> keep it or empty it; a value that is not named here follows its settings in the model. */',
        "export const keep: Record<string, (value: never, asked: Asked) => 'keep' | 'empty'> = {",
        ...endings(model),
        '};',
      ]),
    },
    {
      path: 'shared/rules/examples.ts',
      content: file([
        '/** Turns the plain numbers of a rule example into a call of the exported rule function. Never does the sum itself. */',
        ...(counted.length ? [`import { ${counted.map((r) => name(r.id)).join(', ')} } from './sums';`, ''] : []),
        'export type Adapter = (given: Record<string, number | number[]>) => number | Promise<number>;',
        ...(counted.length ? ['', 'const one = (value: number | number[] | undefined): number | number[] => value ?? 0;'] : []),
        '/** rule ID -> adapter; a rule without one is reported as waiting */',
        'export const examples: Record<string, Adapter | undefined> = {',
        ...counted.map((r) => `  ${q(r.id)}: (given) => ${name(r.id)}({ ${r.names.map((n) => `${q(n)}: one(given[${q(n)}])`).join(', ')} }),`),
        '};',
      ]),
    },
  ];
  if (counted.length) {
    files.push({
      path: 'shared/rules/sums.ts',
      content: file([
        '/** The rules of the book that are a sum. The arithmetic is the book\'s own formula, exact to the last digit. */',
        "import * as formulas from '@generated/formulas';",
        '',
        ...counted.flatMap((r) => [
          `/** ${r.id}: ${safe(model.rules[r.id]!.text)} */`,
          `export function ${name(r.id)}(given: Parameters<typeof formulas.${ruleFunction(r.id)}>[0]): number {`,
          `  return formulas.${ruleFunction(r.id)}(given);`,
          '}',
          '',
        ]),
      ]),
    });
  }
  const prose = Object.keys(model.rules).length - counted.length;
  return answer(files, `${counted.length} rules with a formula are functions now.`, {
    assumptions: prose ? [`${prose} rules are only sentences in the model. They have no function of their own; screens and calls carry them where they can.`] : [],
  });
}

/**
 * A value with a moment that says when it ends (`expires_at`, `valid_until`) stops to count then. A function here stands in
 * for the settings of the value in the model, so it empties on what they name too (`call_ok` empties nothing by itself).
 */
function endings(model: AppModel): string[] {
  return Object.keys(model.shared).sort().flatMap((name) => {
    const shared = model.shared[name]!;
    const field = Object.keys(shared.fields).sort()
      .find((f) => /^(expires|valid|ends|runs)_?(at|until|out_at|on)$/.test(f) && shared.fields[f]!.type === 'moment');
    const on = (shared.empty_on ?? []).filter((event) => event !== 'call_ok');
    return field ? [`  ${q(name)}: (value, asked) => (over(value, ${q(field)}, asked.now)${on.length ? ` || [${on.map(q).join(', ')}].includes(asked.event)` : ''} ? 'empty' : 'keep'),`] : [];
  });
}
