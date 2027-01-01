/** HR-09, 11, 15, 16, 21, 22, 26, 29: moving, asking the server, touching, and no way round a check. */
import ts from 'typescript';
import type { Problem, ScreenModel } from '../../contracts/index.ts';
import { shortRange } from '../../core/index.ts';
import { fullId } from '../deps.ts';
import type { SourceView } from '../source.ts';
import { dotted, headOf, isStringy, possibleTexts, walk } from '../source.ts';
import { APP, at, DRAWN, type HouseRule } from './rule.ts';
import { nearest } from './words.ts';

const fromRuntime = (file: SourceView, node: ts.Node, name: string): boolean => {
  const head = headOf(node);
  const from = head && file.importOf(head);
  return from?.module === '@runtime' && from.name === name;
};
/** `server.addTask(…)` -> 'addTask' */
export function serverCall(file: SourceView, n: ts.Node): string | null {
  return ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && fromRuntime(file, n.expression, 'server') ? n.name.text : null;
}
/** the value given to `id=`, `testID=` or tid(): 'SCR-006.done', with whether it is made for one item */
export function idsIn(file: SourceView, node: ts.Expression): { id: string; item: boolean; node: ts.Node }[] {
  if (ts.isCallExpression(node) && fromRuntime(file, node.expression, 'tid') && node.arguments[0]) return idsIn(file, node.arguments[0]).map((i) => ({ ...i, item: node.arguments.length > 1 }));
  return possibleTexts(node).filter((t) => t.whole).map((t) => ({ id: t.text.split(':')[0]!, item: t.text.includes(':'), node: t.node }));
}

export function knownIds(screen: ScreenModel): Set<string> {
  const ids = new Set([screen.id, `${screen.id}.try_again`, `${screen.id}.back`]); // the two ways out of every error view
  for (const list of [screen.parts, screen.inputs, screen.actions, screen.moments]) for (const key of Object.keys(list)) ids.add(fullId(screen.id, key));
  for (const key of Object.keys(screen.inputs)) ids.add(`${fullId(screen.id, key)}.error`);
  for (const [key, a] of Object.entries(screen.actions)) {
    const id = fullId(screen.id, key);
    for (const [f, rec] of Object.entries(a.failures)) { ids.add(fullId(id, f)); ids.add(`${id}.${rec.code || f}`); }
    for (const end of ['done', 'answer_lost', 'no_internet', 'failed', 'asks']) ids.add(`${id}.${end}`);
    a.works_when.forEach((_, i) => ids.add(`${id}.not_${i + 1}`));
  }
  return ids;
}

const attr = (el: ts.JsxOpeningLikeElement, name: RegExp) => el.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && name.test(p.name.getText()));
const isEl = (n: ts.Node): n is ts.JsxOpeningLikeElement => ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n);
const spreads = (el: ts.JsxOpeningLikeElement) => el.attributes.properties.some((p) => ts.isJsxSpreadAttribute(p));

function testIds(file: SourceView, screen: ScreenModel): Problem[] {
  const known = knownIds(screen);
  const out: Problem[] = [];
  const seen = new Map<string, ts.Node[]>();
  walk(file.sf, (n) => {
    if (!ts.isJsxAttribute(n) || n.name.getText() !== 'testID' || !n.initializer) return;
    const value = ts.isJsxExpression(n.initializer) ? n.initializer.expression : n.initializer;
    if (!value) return;
    for (const id of idsIn(file, value)) {
      if (!known.has(id.id)) out.push(at(file, 'HR-22', id.node, `"${id.id}" is not an ID of this screen's sheet.${nearest(id.id, [...known])}`));
      else if (!id.item && insideMap(n)) out.push(at(file, 'HR-22', id.node, `"${id.id}" repeats for each item. Use tid('${id.id}', item.id).`));
      else if (!id.item) seen.set(id.id, [...(seen.get(id.id) ?? []), n]);
    }
  });
  for (const [id, nodes] of seen) nodes.slice(1).forEach((n) => { if (nodes.some((o) => o !== n && !exclusive(o, n))) out.push(at(file, 'HR-22', n, `"${id}" is used twice at the same time. Each ID belongs to one element.`)); });
  return out;
}
/**
 * `about: task_id` with the value the page was opened with. `about` puts the item behind the ID of every sentence
 * ("SCR-007.done.answer_lost:task-1"), which the book's checks look for without it: it is for a button that stands in each row.
 */
function aboutThePage(file: SourceView, screen: ScreenModel): Problem[] {
  const needs = new Set(screen.needs.map((n) => n.name));
  const out: Problem[] = [];
  walk(file.sf, (n) => {
    if (!ts.isCallExpression(n) || !fromRuntime(file, n.expression, 'useAction') || !n.arguments[1] || !ts.isObjectLiteralExpression(n.arguments[1])) return;
    for (const p of n.arguments[1].properties) {
      const value = ts.isPropertyAssignment(p) ? p.initializer : ts.isShorthandPropertyAssignment(p) ? p.name : null;
      if (!value || p.name?.getText() !== 'about') continue;
      const name = ts.isPropertyAccessExpression(value) ? value.name.text : value.getText();
      if (needs.has(name) && !(ts.isPropertyAccessExpression(value) && /^(item|row)$/.test(value.expression.getText()))) out.push(at(file, 'HR-22', p, `Take "${p.getText()}" out: about is only for a button that stands in every row of a list. With it the sentences of this button carry the wrong ID.`));
    }
  });
  return out;
}
function insideMap(n: ts.Node): boolean {
  for (let up: ts.Node | undefined = n; up; up = up.parent) {
    if (ts.isCallExpression(up) && ts.isPropertyAccessExpression(up.expression) && /^(map|flatMap)$/.test(up.expression.name.text)) return true;
    if (ts.isFunctionDeclaration(up)) return false;
  }
  return false;
}
/** can both be on the screen at once? Only when no choice stands between them and what holds them both */
function exclusive(a: ts.Node, b: ts.Node): boolean {
  const above = new Set<ts.Node>();
  for (let up: ts.Node | undefined = a; up; up = up.parent) above.add(up);
  let shared: ts.Node | undefined = b;
  while (shared && !above.has(shared)) shared = shared.parent;
  const choice = (n: ts.Node) => {
    for (let up: ts.Node | undefined = n; up && up !== shared; up = up.parent) {
      if (ts.isConditionalExpression(up) || ts.isIfStatement(up) || ts.isReturnStatement(up) || ts.isBinaryExpression(up) || ts.isFunctionLike(up) || ts.isCaseClause(up)) return true;
    }
    return !!shared && (ts.isConditionalExpression(shared) || ts.isIfStatement(shared));
  };
  return choice(a) || choice(b);
}

/** Writing calls that start without a touch: in an effect, or while the screen is drawn. */
function untouchedWrites(file: SourceView, writes: (call: string) => boolean): Problem[] {
  const out: Problem[] = [];
  const actions = new Map<string, string>(); // const save = useAction(server.addTask, …)
  walk(file.sf, (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isCallExpression(n.initializer) && fromRuntime(file, n.initializer.expression, 'useAction') && n.initializer.arguments[0]) {
      const call = serverCall(file, n.initializer.arguments[0]);
      if (call && writes(call)) actions.set(n.name.text, call);
    }
  });
  const sends = (n: ts.Node): string | null => {
    if (!ts.isCallExpression(n)) return null;
    const direct = serverCall(file, n.expression);
    if (direct) return writes(direct) ? direct : null;
    const [name, member] = dotted(n.expression).split('.');
    return member === 'run' ? actions.get(name!) ?? null : null;
  };
  const functions = new Map<string, string>(); // a local function that sends
  walk(file.sf, (n) => {
    const name = ts.isFunctionDeclaration(n) ? n.name?.text : ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isArrowFunction(n.initializer) ? n.name.text : undefined;
    if (!name || /^[A-Z]/.test(name)) return;
    walk(n, (c) => { const call = sends(c); if (call) functions.set(name, call); });
  });
  walk(file.sf, (n) => {
    if (!ts.isCallExpression(n)) return;
    const call = sends(n) ?? (ts.isIdentifier(n.expression) ? functions.get(n.expression.text) ?? null : null);
    if (!call) return;
    let holder: ts.Node = n;
    for (let up: ts.Node | undefined = n.parent; up; up = up.parent) {
      if (ts.isCallExpression(up) && /^(React\.)?use(Layout|Focus|Insertion)?Effect$|^useMemo$/.test(dotted(up.expression))) {
        out.push(at(file, 'HR-26', n, `${call} saves something and runs without a touch. Send it from the button the sheet names.`));
        return;
      }
      if (ts.isFunctionLike(up)) { holder = up; const name = file.symbol(up.getChildAt(0)); if (ts.isFunctionDeclaration(up) && name && /^[A-Z]/.test(name)) { if (directIn(n, up)) out.push(at(file, 'HR-26', n, `${call} runs each time the screen is drawn. Send it from the button the sheet names.`)); return; } }
    }
    void holder;
  });
  return out;
}
function directIn(n: ts.Node, fn: ts.Node): boolean {
  for (let up = n.parent; up; up = up.parent) { if (up === fn) return true; if (ts.isFunctionLike(up)) return false; }
  return false;
}

export const actingRules: HouseRule[] = [
  {
    id: 'HR-09', covers: DRAWN, what: 'a path by hand, an unknown route or wrong route values',
    find: (f, c) => {
      const out: Problem[] = [];
      const routes = new Map(Object.values(c.model.screens).map((s) => [s.name, s]));
      walk(f.sf, (n) => {
        if (ts.isJsxAttribute(n) && n.name.getText() === 'href') out.push(at(f, 'HR-09', n, 'href is a path by hand. Use go.<screen>() from "@runtime".'));
        if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || !ts.isIdentifier(n.expression.expression)) return;
        const name = n.expression.name.text;
        const head = n.expression.expression;
        if (/^(router|navigation)$/.test(head.text) && /^(push|replace|navigate|goBack|back|dismiss\w*)$/.test(name)) out.push(at(f, 'HR-09', n, `${head.text}.${name}() is not used here. Use go.<screen>() or go.back() from "@runtime".`));
        if (!fromRuntime(f, head, 'go') || name === 'back') return;
        const route = routes.get(name);
        if (!route) { out.push(at(f, 'HR-09', n, `There is no screen "${name}".${nearest(name, [...routes.keys()])}`)); return; }
        const need = route.needs.filter((v) => v.required).map((v) => v.name);
        const given = n.arguments[0];
        if (!need.length || (given && !ts.isObjectLiteralExpression(given)) || given?.properties.some((p) => ts.isSpreadAssignment(p))) return;
        const names = given?.properties.map((p) => p.name?.getText() ?? '') ?? [];
        const missing = need.filter((v) => !names.includes(v));
        if (missing.length) out.push(at(f, 'HR-09', n, `go.${name} needs ${missing.join(', ')}. Add it to the values.`));
      });
      return out;
    },
  },
  {
    id: 'HR-11', covers: DRAWN, what: 'an answer nobody looks at',
    find: (f) => {
      const out: Problem[] = [];
      const asks = (e: ts.Expression): string | null => {
        const inner = ts.isAwaitExpression(e) || ts.isParenthesizedExpression(e) || ts.isVoidExpression(e) ? asks((e as ts.AwaitExpression).expression) : null;
        return inner ?? (ts.isCallExpression(e) ? serverCall(f, e.expression) : null);
      };
      walk(f.sf, (n) => {
        if (ts.isExpressionStatement(n) && asks(n.expression)) out.push(at(f, 'HR-11', n, `The answer of ${asks(n.expression)} is dropped. Look at .ok and show the book's words when it is false.`));
        if (ts.isPropertyAccessExpression(n) && n.name.text === 'value' && asks(n.expression)) out.push(at(f, 'HR-11', n, `.value of ${asks(n.expression)} is used without looking at .ok. Keep the answer first, then ask .ok.`));
        if (ts.isVariableDeclaration(n) && n.initializer && ts.isAwaitExpression(n.initializer) && asks(n.initializer) && ts.isIdentifier(n.name)) {
          const name = n.name.text;
          let scope: ts.Node = n;
          while (scope.parent && !ts.isFunctionLike(scope)) scope = scope.parent;
          let value = false; let ok = false;
          walk(scope, (c) => {
            if (ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.expression) && c.expression.text === name) { if (c.name.text === 'value') value = true; if (/^(ok|code)$/.test(c.name.text)) ok = true; }
          });
          if (value && !ok) out.push(at(f, 'HR-11', n, `${name}.value is used without looking at ${name}.ok. Ask ${name}.ok first.`));
        }
      });
      return out;
    },
  },
  {
    id: 'HR-15', covers: [...APP, 'test'], what: 'a way round a check',
    find: (f) => {
      const out: Problem[] = [];
      walk(f.sf, (n) => {
        if (n.kind === ts.SyntaxKind.AnyKeyword) out.push(at(f, 'HR-15', n, '`any` switches the type check off. Use the type from "@generated/types" or unknown with a check.'));
        if (ts.isAsExpression(n) && ts.isAsExpression(n.expression) && n.expression.type.kind === ts.SyntaxKind.UnknownKeyword) out.push(at(f, 'HR-15', n, '`as unknown as` switches the type check off. Use the right type.'));
      });
      for (const c of f.comments()) if (/@ts-(ignore|expect-error|nocheck)|eslint-disable|eslint-enable/.test(c.text)) out.push({ check: 'HR-15', file: f.path, line: f.line(c.pos), symbol: null, message: 'A comment may not switch a check off. Fix the cause, or ask for an exception with request.' });
      return out;
    },
  },
  {
    id: 'HR-16', covers: APP, what: 'an empty catch or a promise nobody waits for',
    find: (f) => {
      const out: Problem[] = [];
      const slow = new Set<string>();
      walk(f.sf, (n) => {
        const fn = ts.isFunctionDeclaration(n) ? n : ts.isVariableDeclaration(n) && n.initializer && ts.isArrowFunction(n.initializer) ? n.initializer : null;
        const name = ts.isFunctionDeclaration(n) ? n.name : ts.isVariableDeclaration(n) ? n.name : null;
        if (fn && name && ts.isIdentifier(name) && fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)) slow.add(name.text);
      });
      walk(f.sf, (n) => {
        if (ts.isCatchClause(n) && n.block.statements.length === 0) out.push(at(f, 'HR-16', n, 'An empty catch hides the error. Handle it, or let it go up.'));
        if (!ts.isExpressionStatement(n) || !ts.isCallExpression(n.expression)) return;
        const e = n.expression;
        const chained = ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === 'then' && e.arguments.length < 2;
        if (chained || (ts.isIdentifier(e.expression) && slow.has(e.expression.text))) out.push(at(f, 'HR-16', n, 'Nobody waits for this promise, so its error is lost. Use await, or handle the failure.'));
      });
      return out;
    },
  },
  {
    id: 'HR-21', covers: DRAWN, what: 'something to press without a book ID',
    find: (f) => {
      const out: Problem[] = [];
      walk(f.sf, (n) => {
        if (!isEl(n)) return;
        const press = attr(n, /^on(Press|LongPress|Change|ChangeText|Submit|Select)$/);
        if (press && !attr(n, /^(testID|id|of|action)$/) && !spreads(n)) out.push(at(f, 'HR-21', n, `<${n.tagName.getText()}> can be pressed but has no testID. ${f.path.startsWith('frontend/kit/') ? 'Pass the testID prop on.' : 'Give it the ID of the sheet.'}`));
      });
      return out;
    },
  },
  { id: 'HR-22', covers: ['screen'], what: 'a testID that is not a book ID, or twice', find: (f, c) => (c.screen ? [...testIds(f, c.screen), ...aboutThePage(f, c.screen)] : []) },
  {
    id: 'HR-33', covers: ['screen'], what: 'a small number that has to be typed',
    find: (f, c) => {
      const out: Problem[] = [];
      const few = new Map(Object.entries(c.screen?.inputs ?? {}).flatMap(([k, i]) => { const range = shortRange(i.type, i.limits); return range ? [[fullId(c.screen!.id, k), range] as const] : []; }));
      if (few.size) walk(f.sf, (n) => {
        if (!isEl(n) || !/^(Number|Text|Long)?Field$/.test(n.tagName.getText())) return;
        const given = attr(n, /^testID$/)?.initializer;
        const value = given && ts.isJsxExpression(given) ? given.expression : given;
        for (const { id } of value ? idsIn(f, value as ts.Expression) : []) {
          const range = few.get(id);
          if (range) out.push(at(f, 'HR-33', n, `${id} goes from ${range.min} to ${range.max}, so nobody types it. Use the kit's part for a small number, or <Stepper testID label value onChange min={${range.min}} max={${range.max}}${range.step === 1 ? '' : ` step={${range.step}}`} /> from @kit.`));
        }
      });
      return out;
    },
  },
  { id: 'HR-26', covers: DRAWN, what: 'a writing call without a touch', find: (f, c) => untouchedWrites(f, (call) => c.model.calls[call]?.writes ?? false) },
  {
    id: 'HR-29', covers: DRAWN, what: 'a screen that handles the sign-in',
    find: (f) => {
      const out: Problem[] = [];
      walk(f.sf, (n) => {
        if (ts.isCallExpression(n) && /^\w+\.me\.(set|empty)$/.test(dotted(n.expression)) && fromRuntime(f, n.expression, 'shared')) out.push(at(f, 'HR-29', n, 'shared.me belongs to the sign-in, which the app handles. Remove this.'));
      });
      return out;
    },
  },
];
