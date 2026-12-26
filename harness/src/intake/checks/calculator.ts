/**
 * Works out a rule's formula exactly, with whole-number fractions (check B20). A port of agent 3's calculator.py. The generators
 * turn a formula into code for the app and never work it out here, and running text as code is forbidden, so this one reads and counts.
 */
type Fraction = readonly [bigint, bigint];
type Value = Fraction | Fraction[];
type Token = { kind: 'number' | 'name' | 'sign' | 'end'; text: string };

const FUNCTIONS = new Set(['min', 'max', 'round', 'floor', 'ceil', 'sum', 'count']);
const ALIKE: Record<string, string> = { '×': '*', '·': '*', '÷': '/', ':': '/', '−': '-', '–': '-' };
const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)|([-+*/%(),]))/y;
const NUMBER = /^-?\d+(?:\.\d+)?$/;

const isList = (v: Value): v is Fraction[] => Array.isArray(v[0]);
const isEmpty = (v: Value): boolean => v.length === 0;
const size = (a: bigint): bigint => (a < 0n ? -a : a);
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? size(a) : gcd(b, a % b));
function fraction(top: bigint, bottom: bigint): Fraction {
  if (bottom === 0n) throw new Error('it divides by zero');
  const by = (gcd(top, bottom) || 1n) * (bottom < 0n ? -1n : 1n);
  return [top / by, bottom / by];
}
const down = ([a, b]: Fraction): bigint => (a >= 0n ? a / b : -((-a + b - 1n) / b));
const less = (a: Fraction, b: Fraction): boolean => a[0] * b[1] < b[0] * a[1];
const plus = (a: Fraction, b: Fraction) => fraction(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const minus = (a: Fraction, b: Fraction) => fraction(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const times = (a: Fraction, b: Fraction) => fraction(a[0] * b[0], a[1] * b[1]);
const over = (a: Fraction, b: Fraction) => fraction(a[0] * b[1], a[1] * b[0]);
const rest = (a: Fraction, b: Fraction) => minus(a, times(b, [down(over(a, b)), 1n]));

export function numberOf(text: string): Fraction {
  const clean = text.trim().replace('−', '-');
  if (!NUMBER.test(clean)) throw new Error(`“${text}” is no number`);
  const [whole = '0', part = ''] = clean.split('.');
  return fraction(BigInt(whole + part), 10n ** BigInt(part.length));
}

function both(a: Value, b: Value, run: (x: Fraction, y: Fraction) => Fraction): Value {
  if (!isList(a) && !isList(b)) return run(a, b);
  const n = isList(a) ? a.length : b.length;
  if (isList(a) && isList(b) && a.length !== b.length) throw new Error('two lists of different length do not fit');
  return Array.from({ length: n }, (_, i) => run(isList(a) ? a[i]! : a, isList(b) ? b[i]! : b));
}

function tokens(formula: string): Token[] {
  const text = [...formula].map((letter) => ALIKE[letter] ?? letter).join('').trimEnd();
  if (text.length > 2000) throw new Error('the formula is too long');
  const found: Token[] = [];
  for (TOKEN.lastIndex = 0; TOKEN.lastIndex < text.length;) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(text);
    if (!m) throw new Error(`“${text.slice(at, at + 12)}” cannot be read as arithmetic`);
    found.push(m[1] ? { kind: 'number', text: m[1] } : m[2] ? { kind: 'name', text: m[2] } : { kind: 'sign', text: m[3]! });
  }
  return found;
}

function workOut(formula: string, values: Map<string, Value>): Fraction {
  const list = tokens(formula);
  let at = 0;
  let deep = 0;
  const peek = (n = 0): Token => list[at + n] ?? { kind: 'end', text: '' };
  const sign = (...signs: string[]): string => (peek().kind === 'sign' && signs.includes(peek().text) ? list[at++]!.text : '');
  const need = (text: string) => { if (!sign(text)) throw new Error(`“${text}” is missing`); };
  const starts = (t: Token) => t.kind === 'number' || t.kind === 'name' || t.text === '(';

  function sum(): Value {
    if (++deep > 40) throw new Error('too many brackets');
    let out = product();
    for (let s = sign('+', '-'); s; s = sign('+', '-')) out = both(out, product(), s === '+' ? plus : minus);
    deep -= 1;
    return out;
  }
  function product(): Value {
    let out = signed();
    for (let s = sign('*', '/', '%'); s; s = sign('*', '/', '%')) out = both(out, signed(), s === '*' ? times : s === '/' ? over : rest);
    return out;
  }
  function signed(): Value {
    let turned = false;
    for (let s = sign('-', '+'); s; s = sign('-', '+')) if (s === '-') turned = !turned;
    let out = one();
    while (peek().text === '%' && !starts(peek(1))) { at += 1; out = both(out, [100n, 1n], over); }
    return turned ? both(out, [-1n, 1n], times) : out;
  }
  function one(): Value {
    const t = peek();
    at += 1;
    if (t.kind === 'number') return numberOf(t.text);
    if (t.kind === 'name' && FUNCTIONS.has(t.text) && sign('(')) return call(t.text);
    if (t.kind === 'name') {
      const value = values.get(t.text);
      if (!value) throw new Error(`“${t.text}” has no value`);
      return value;
    }
    if (t.text !== '(') throw new Error(t.kind === 'end' ? 'it ends too early' : `“${t.text}” stands where a number is needed`);
    const out = sum();
    need(')');
    return out;
  }
  function call(name: string): Value {
    const args = [sum()];
    while (sign(',')) args.push(sum());
    need(')');
    if (['sum', 'count', 'min', 'max'].includes(name)) {
      const flat = args.flatMap((a) => (isEmpty(a) ? [] : isList(a) ? a : [a]));
      if (name === 'sum') return flat.reduce(plus, [0n, 1n]);
      if (name === 'count') return [BigInt(flat.length), 1n];
      if (!flat[0]) throw new Error(`${name} of nothing`);
      return flat.reduce((a, b) => ((name === 'min') === less(b, a) ? b : a));
    }
    const digits = name === 'round' && args.length === 2 ? args.pop()! : ([0n, 1n] as const);
    if (args.length !== 1 || isList(digits) || digits[1] !== 1n || digits[0] < 0n || digits[0] > 6n) throw new Error(`${name} takes one number`);
    const step: Fraction = [10n ** digits[0], 1n];
    const single = (x: Fraction): Fraction => {
      if (name === 'floor') return [down(x), 1n];
      if (name === 'ceil') return [-down([-x[0], x[1]]), 1n];
      const up = down(plus(times([size(x[0]), x[1]], step), [1n, 2n])); // a half goes away from zero, as on a bill
      return over([x[0] < 0n ? -up : up, 1n], step);
    };
    const x = args[0]!;
    return isList(x) ? x.map(single) : single(x);
  }

  const out = sum();
  if (peek().kind !== 'end') throw new Error(`“${peek().text}” stands where nothing was expected`);
  if (isList(out)) throw new Error('it gives a list, not one number');
  return out;
}

const shown = ([a, b]: Fraction): string => (b === 1n ? `${a}` : `${a}/${b}`);

/** '' when the example is right or has no formula; else what is wrong. */
export function wrongExample(example: { formula: string; inputs: string[]; expected: string }): string {
  if (!example.formula.trim()) return '';
  const values = new Map<string, Value>();
  for (const row of example.inputs) {
    const [name = '', right = ''] = [row.slice(0, row.indexOf('=')).trim(), row.slice(row.indexOf('=') + 1)];
    const parts = right.split(',').map((p) => p.trim());
    if (row.includes('=') && parts.every((p) => NUMBER.test(p))) values.set(name, parts.length > 1 ? parts.map(numberOf) : numberOf(parts[0]!));
  }
  try {
    const got = workOut(example.formula, values);
    const wanted = numberOf(example.expected);
    return got[0] === wanted[0] && got[1] === wanted[1] ? '' : `“${example.formula}” gives ${shown(got)}, not ${example.expected.trim()}`;
  } catch (error) {
    return `“${example.formula}” cannot be worked out: ${error instanceof Error ? error.message : String(error)}`;
  }
}
