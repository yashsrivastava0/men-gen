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
        "export { stillCounts } from './state-keep';",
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
        '/** shared value -> does it still count? `false` empties it. A value that is not named here stays until its own settings end it. */',
        'export const stillCounts: Record<string, (value: Record<string, unknown>, now: string) => boolean> = {',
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

/** A value with a moment that says when it ends (`expires_at`, `valid_until`) stops to count then. */
function endings(model: AppModel): string[] {
  return Object.keys(model.shared).sort().flatMap((name) => {
    const field = Object.keys(model.shared[name]!.fields).sort()
      .find((f) => /^(expires|valid|ends|runs)_?(at|until|out_at|on)$/.test(f) && model.shared[name]!.fields[f]!.type === 'moment');
    return field ? [`  ${q(name)}: (value, now) => typeof value[${q(field)}] !== 'string' || value[${q(field)}] > now,`] : [];
  });
}
