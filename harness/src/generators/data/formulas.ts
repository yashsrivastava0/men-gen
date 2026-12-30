/** Rule formulas as TypeScript (design 2.7): our own reader, exact fractions, no eval. A port of agent 3's calculator. */
import type { AppModel } from '../../contracts/index.ts';
import { doc, file, property, quote, sortedEntries, importLine } from '../shared/text.ts';

const FUNCTIONS = new Set(['min', 'max', 'round', 'floor', 'ceil', 'sum', 'count']);
const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)|([-+*/%(),]))/y;
const ALIKE: Record<string, string> = { '×': '*', '·': '*', '÷': '/', ':': '/', '−': '-', '–': '-' };
type Token = { kind: 'number' | 'name' | 'sign' | 'end'; text: string };
const END: Token = { kind: 'end', text: '' };

function tokens(formula: string): Token[] {
  const text = [...formula].map((letter) => ALIKE[letter] ?? letter).join('').trimEnd();
  if (text.length > 2000) throw new Error('the formula is too long');
  const found: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const at = TOKEN.lastIndex;
    const match = TOKEN.exec(text);
    if (!match) throw new Error(`"${text.slice(at, at + 12)}" cannot be read as arithmetic`);
    found.push(match[1] ? { kind: 'number', text: match[1] } : match[2] ? { kind: 'name', text: match[2] } : { kind: 'sign', text: match[3]! });
  }
  return found;
}

/** The formula as one TypeScript expression over the helpers of formulas.ts, and the names it uses. Throws when it is a sentence. */
export function compile(formula: string): { code: string; names: string[] } {
  const list = tokens(formula);
  const names = new Set<string>();
  let at = 0;
  let deep = 0;
  const peek = (n = 0): Token => list[at + n] ?? END;
  const sign = (...signs: string[]): string => (peek().kind === 'sign' && signs.includes(peek().text) ? list[at++]!.text : '');
  const need = (text: string) => { if (!sign(text)) throw new Error(`"${text}" is missing`); };
  const starts = (token: Token) => token.kind === 'number' || token.kind === 'name' || (token.kind === 'sign' && token.text === '(');

  function sum(): string {
    if (++deep > 40) throw new Error('too many brackets');
    let code = product();
    for (let s = sign('+', '-'); s; s = sign('+', '-')) code = `${s === '+' ? 'plus' : 'minus'}(${code}, ${product()})`;
    deep--;
    return code;
  }
  function product(): string {
    let code = signed();
    for (let s = sign('*', '/', '%'); s; s = sign('*', '/', '%')) code = `${s === '*' ? 'times' : s === '/' ? 'over' : 'rest'}(${code}, ${signed()})`;
    return code;
  }
  function signed(): string {
    let minus = false;
    for (let s = sign('-', '+'); s; s = sign('-', '+')) if (s === '-') minus = !minus;
    let code = one();
    while (peek().kind === 'sign' && peek().text === '%' && !starts(peek(1))) { at++; code = `over(${code}, num('100'))`; }
    return minus ? `times(${code}, num('-1'))` : code;
  }
  function one(): string {
    const token = list[at++] ?? END;
    if (token.kind === 'number') return `num('${token.text}')`;
    if (token.kind === 'name' && FUNCTIONS.has(token.text) && sign('(')) {
      const args = [sum()];
      while (sign(',')) args.push(sum());
      need(')');
      if (token.text === 'round' ? args.length > 2 : ['floor', 'ceil'].includes(token.text) && args.length > 1) throw new Error(`${token.text} takes one number`);
      return `${token.text}(${args.join(', ')})`;
    }
    if (token.kind === 'name') { names.add(token.text); return `of(given[${quote(token.text)}])`; }
    if (token.kind === 'sign' && token.text === '(') { const code = sum(); need(')'); return code; }
    throw new Error(token.kind === 'end' ? 'it ends too early' : `"${token.text}" stands where a number is needed`);
  }
  const code = sum();
  if (peek().kind !== 'end') throw new Error(`"${peek().text}" stands where nothing was expected`);
  return { code, names: [...names] };
}

/** The book's `count=2, 4` as numbers; a value that is no number only explains and is left out. */
export function numbersOf(inputs: Record<string, string>): Record<string, number | number[]> {
  const found: Record<string, number | number[]> = {};
  for (const [name, text] of sortedEntries(inputs)) {
    const parts = String(text).split(',').map((part) => part.trim().replace('−', '-'));
    if (parts.every((part) => /^-?\d+(\.\d+)?$/.test(part))) found[name] = parts.length > 1 ? parts.map(Number) : Number(parts[0]);
  }
  return found;
}

export const ruleFunction = (id: string) => id.replace(/[^A-Za-z0-9]/g, '_');

/** The rules whose formula can be read and whose example gives a value for each name. */
export function formulaRules(model: AppModel): { id: string; code: string; names: string[]; inputs: Record<string, number | number[]>; expected: number | null }[] {
  return sortedEntries(model.rules).flatMap(([id, rule]) => {
    if (!rule.formula.trim()) return [];
    try {
      const expected = rule.expected.trim();
      return [{ id, ...compile(rule.formula), inputs: numbersOf(rule.inputs), expected: /^-?\d+(\.\d+)?$/.test(expected) ? Number(expected) : null }];
    } catch {
      return []; // a sentence, not arithmetic: the rule's own text stays with the rules worker
    }
  });
}

const HELPERS = `/** Exact fractions: nothing is lost on the way. A name may stand for a list; lists go row by row. */
export type Given = number | readonly number[];
interface Part { n: bigint; d: bigint }
type Value = Part | Part[];
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));
const part = (n: bigint, d: bigint): Part => {
  if (d === 0n) throw new Error('A formula divides by zero.');
  const by = gcd(n, d) * (d < 0n ? -1n : 1n);
  return by === 0n ? { n: 0n, d: 1n } : { n: n / by, d: d / by };
};
const num = (text: string): Part => {
  const found = /^(-?)(\\d+)(?:\\.(\\d+))?$/.exec(text);
  if (!found) throw new Error('A formula was given something that is no number.');
  const digits = found[3] ?? '';
  return part(BigInt(found[1]! + found[2]! + digits), 10n ** BigInt(digits.length));
};
const plain = (value: number): Part => {
  if (!Number.isFinite(value)) throw new Error('A formula was given something that is no number.');
  return num(/e/i.test(String(value)) ? value.toFixed(20) : String(value));
};
const of = (value: Given): Value => (typeof value === 'number' ? plain(value) : value.map(plain));
const both = (a: Value, b: Value, one: (x: Part, y: Part) => Part): Value => {
  if (!Array.isArray(a) && !Array.isArray(b)) return one(a, b);
  const left = Array.isArray(a) ? a : (b as Part[]).map(() => a);
  const right = Array.isArray(b) ? b : left.map(() => b);
  if (left.length !== right.length) throw new Error('Two lists of a formula do not have the same length.');
  return left.map((x, i) => one(x, right[i]!));
};
const down = (x: Part): bigint => (x.n >= 0n ? x.n / x.d : -((-x.n + x.d - 1n) / x.d));
const plus = (a: Value, b: Value) => both(a, b, (x, y) => part(x.n * y.d + y.n * x.d, x.d * y.d));
const minus = (a: Value, b: Value) => both(a, b, (x, y) => part(x.n * y.d - y.n * x.d, x.d * y.d));
const times = (a: Value, b: Value) => both(a, b, (x, y) => part(x.n * y.n, x.d * y.d));
const over = (a: Value, b: Value) => both(a, b, (x, y) => part(x.n * y.d, x.d * y.n));
const rest = (a: Value, b: Value) => both(a, b, (x, y) => {
  const times = down(part(x.n * y.d, x.d * y.n));
  return part(x.n * y.d - times * y.n * x.d, x.d * y.d);
});
const flat = (values: Value[]): Part[] => values.flat();
const sum = (...values: Value[]): Part => flat(values).reduce((x, y) => part(x.n * y.d + y.n * x.d, x.d * y.d), { n: 0n, d: 1n });
const count = (...values: Value[]): Part => ({ n: BigInt(flat(values).length), d: 1n });
const pick = (values: Value[], wins: (x: Part, y: Part) => boolean): Part => {
  const [first, ...others] = flat(values);
  if (!first) throw new Error('A formula asks for the smallest or largest of nothing.');
  return others.reduce((x, y) => (wins(y, x) ? y : x), first);
};
const min = (...values: Value[]) => pick(values, (x, y) => x.n * y.d < y.n * x.d);
const max = (...values: Value[]) => pick(values, (x, y) => x.n * y.d > y.n * x.d);
const each = (value: Value, one: (x: Part) => Part): Value => (Array.isArray(value) ? value.map(one) : one(value));
const floor = (value: Value) => each(value, (x) => ({ n: down(x), d: 1n }));
const ceil = (value: Value) => each(value, (x) => ({ n: -down({ n: -x.n, d: x.d }), d: 1n }));
/** half away from zero, as on a bill */
const round = (value: Value, digits: Value = { n: 0n, d: 1n }) => each(value, (x) => {
  const step = 10n ** (Array.isArray(digits) ? 0n : digits.n);
  const up = down(part((x.n < 0n ? -x.n : x.n) * step * 2n + x.d, x.d * 2n));
  return part(x.n < 0n ? -up : up, step);
});
const answer = (value: Value): number => {
  if (Array.isArray(value)) throw new Error('A formula gives a list, not one number.');
  return Number(value.n) / Number(value.d);
};
export const helpers = { num, of, plus, minus, times, over, rest, sum, count, min, max, floor, ceil, round, answer };`;

export function formulasFile(model: AppModel): string {
  return file([
    ...HELPERS.split('\n'), '',
    ...formulaRules(model).flatMap(({ id, code, names }) => [
      ...doc(`${id}: ${model.rules[id]!.formula}`),
      `export function ${ruleFunction(id)}(given: { ${names.map((name) => `${property(name)}: Given`).join('; ')} }): number {`,
      ...(names.length ? [] : ['  void given;']),
      `  return answer(${code});`, '}', '',
    ]),
  ]);
}

/** One test for each example. No adapter yet: it is skipped as waiting, so it is never counted as a pass. */
export function ruleTests(model: AppModel, out: Map<string, string | Uint8Array>): void {
  for (const { id, inputs, expected } of formulaRules(model)) {
    if (expected === null) continue;
    out.set(`tests/generated/rules/${id}.test.ts`, file([
      importLine('{ expect, test }', 'vitest'),
      importLine('{ examples }', '../../../shared/rules/examples'), '',
      `const id = ${quote(id)};`,
      'const adapter = examples[id];',
      'const run = adapter ? test : test.skip;',
      "run(`${adapter ? '' : 'waiting: '}${id} gives the result of its example`, async () => {",
      `  expect(await adapter!(${JSON.stringify(inputs)})).toBe(${expected});`,
      '});',
      'export {};',
    ]));
  }
}
