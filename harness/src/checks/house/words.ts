/** HR-07, HR-08, HR-18: every text a person sees comes from the words of the app. */
import ts from 'typescript';
import type { AppModel, Problem } from '../../contracts/index.ts';
import type { SourceView } from '../source.ts';
import { isStringy, possibleTexts, walk } from '../source.ts';
import { at, DRAWN, type HouseRule, type RuleContext } from './rule.ts';

const SPOKEN_PROPS = /^(title|subtitle|label|placeholder|accessibilityLabel|accessibilityHint|accessibilityValue|aria-label|alt|text|message|hint|caption|heading|helper|helperText|error|errorText|confirmLabel|cancelLabel|emptyText|children)$/;
const LETTERS = /[\p{L}\p{N}]/u;

export function sayCalls(file: SourceView): { node: ts.CallExpression; keys: { text: string; node: ts.Node }[] }[] {
  const out: ReturnType<typeof sayCalls> = [];
  walk(file.sf, (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.arguments[0]) {
      const from = file.importOf(n.expression);
      if (from?.name === 'say' && from.module === '@runtime') out.push({ node: n, keys: possibleTexts(n.arguments[0]).filter((t) => t.whole) });
    }
  });
  return out;
}

export const PLURAL_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];
const FORM = new RegExp(`^(.+)\\.(${PLURAL_FORMS.join('|')})$`);

/**
 * The plain keys of plural words, as the generator makes them (src/generators/app/words.ts, pluralKeys): wherever there is
 * an `.other` form, `say('x.count', { count })` picks a form while running. It takes `count` and every value of its forms.
 */
export function pluralWords(all: AppModel['words']): AppModel['words'][string] {
  const entries = Object.values(all).flatMap((words) => Object.entries(words));
  const plain: AppModel['words'][string] = {};
  for (const [key, word] of entries) if (key.endsWith('.other')) plain[key.slice(0, -'.other'.length)] = { ...word, placeholders: ['count'] };
  for (const [key, word] of entries) {
    const base = Object.hasOwn(plain, key) ? key : FORM.exec(key)?.[1] ?? '';
    if (Object.hasOwn(plain, base)) plain[base]!.placeholders = [...new Set([...plain[base]!.placeholders, ...word.placeholders])];
  }
  return plain;
}

/** The words of the app's main language, and the plain keys of its plurals. */
export const wordsOf = (ctx: Pick<RuleContext, 'model'>): AppModel['words'][string] => ({ ...ctx.model.words[ctx.model.app.languages[0] ?? ''], ...pluralWords(ctx.model.words) });

export function nearest(name: string, known: string[]): string {
  const score = (a: string, b: string) => {
    let same = 0;
    while (same < a.length && a[same] === b[same]) same += 1;
    return same * 2 - Math.abs(a.length - b.length);
  };
  const best = [...known].sort((a, b) => score(name, b) - score(name, a) || (a < b ? -1 : 1))[0];
  return best ? ` Did you mean "${best}"?` : '';
}

function typedText(file: SourceView, ctx: RuleContext): Problem[] {
  const out: Problem[] = [];
  const words = wordsOf(ctx);
  const say = (node: ts.Node, text: string) => out.push(at(file, 'HR-07', node, `"${text.trim().slice(0, 40)}" is written in the code. ${file.path.startsWith('frontend/kit/') ? 'A part has no words of its own: take it as a prop without a default, and the screen passes it.' : "Use say('<key>') with a word of the sheet."}`));
  walk(file.sf, (n) => {
    if (ts.isJsxText(n) && LETTERS.test(n.text)) say(n, n.text);
    if (ts.isJsxExpression(n) && n.expression && !ts.isJsxAttribute(n.parent)) possibleTexts(n.expression).forEach((t) => LETTERS.test(t.text) && !(t.text in words) && say(t.node, t.text));
    if (ts.isJsxAttribute(n) && n.initializer && ts.isIdentifier(n.name) ? SPOKEN_PROPS.test(n.name.text) : ts.isJsxAttribute(n) && n.initializer && SPOKEN_PROPS.test(n.name.getText())) {
      const init = (n as ts.JsxAttribute).initializer!;
      const value = ts.isJsxExpression(init) ? init.expression : init;
      if (value) possibleTexts(value).forEach((t) => LETTERS.test(t.text) && !(t.text in words) && say(t.node, t.text));
    }
  });
  return out;
}

function wordKeys(file: SourceView, ctx: RuleContext): Problem[] {
  const words = wordsOf(ctx);
  if (Object.keys(words).length === 0) return [];
  return sayCalls(file).flatMap(({ node, keys }) => keys.flatMap((k) => {
    const word = words[k.text];
    if (!word) return [at(file, 'HR-08', k.node, `There is no word "${k.text}".${nearest(k.text, Object.keys(words))}`)];
    const given = node.arguments[1];
    if (word.placeholders.length === 0) return [];
    if (!given) return [at(file, 'HR-08', k.node, `"${k.text}" needs the value ${word.placeholders.join(', ')}. Give it as the second argument.`)];
    if (!ts.isObjectLiteralExpression(given) || given.properties.some((p) => ts.isSpreadAssignment(p))) return [];
    const names = given.properties.map((p) => (p.name && (ts.isIdentifier(p.name) || isStringy(p.name)) ? p.name.text : ''));
    const missing = word.placeholders.filter((p) => !names.includes(p));
    return missing.length ? [at(file, 'HR-08', k.node, `"${k.text}" also needs ${missing.join(', ')}. Add it to the values.`)] : [];
  }));
}

function demoValues(file: SourceView, ctx: RuleContext): Problem[] {
  const out: Problem[] = [];
  walk(file.sf, (n) => {
    if (ts.isImportDeclaration(n)) return 'stop';
    if (ts.isJsxAttribute(n) && /^(testID|key|className|name|kind|variant)$/.test(n.name.getText())) return 'stop';
    const text = isStringy(n) || ts.isJsxText(n) ? n.text.trim() : ts.isNumericLiteral(n) && n.text.length >= 4 ? n.text : '';
    if (text && ctx.spoken.has(text)) out.push(at(file, 'HR-18', n, `"${text.slice(0, 40)}" is a value of the demo or test data. Show what the call answers.`));
    return undefined;
  });
  return out;
}

export const wordRules: HouseRule[] = [
  { id: 'HR-07', covers: DRAWN, what: 'a text typed into the code', find: typedText },
  { id: 'HR-08', covers: DRAWN, what: 'an unknown word or a missing value for it', find: wordKeys },
  { id: 'HR-18', covers: ['screen', 'call'], what: 'demo or test values in the code', find: demoValues },
];

/** Strings of demo rows that would give a typed-in value away: names, titles, IDs. Choices, states and references to words are left out. */
export function spokenValues(ctx: Pick<RuleContext, 'model'>, extra: { thing: string; values: Record<string, unknown> }[] = []): Set<string> {
  const { model } = ctx;
  const common = new Set<string>(['true', 'false', 'none', 'open', 'done', ...Object.keys(model.things), ...Object.keys(model.calls), ...Object.values(model.screens).map((s) => s.name)]);
  for (const t of Object.values(model.things)) {
    t.states.forEach((s) => common.add(s.name));
    for (const f of Object.values(t.fields)) { common.add(f.name); f.choices.forEach((c) => common.add(c)); }
  }
  const found = new Set<string>();
  const take = (v: unknown): void => {
    if (typeof v === 'string' && v.trim().length >= 3 && !v.startsWith('@') && !common.has(v)) found.add(v.trim());
    else if (typeof v === 'number' && Math.abs(v) >= 1000 && v % 1000 !== 0) found.add(String(v));
    else if (Array.isArray(v)) v.forEach(take);
    else if (v && typeof v === 'object') Object.values(v).forEach(take);
  };
  [...model.demo.rows, ...extra].forEach((r) => take(r.values));
  return found;
}
