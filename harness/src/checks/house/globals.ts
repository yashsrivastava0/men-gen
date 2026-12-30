/** HR-10, 12, 13, 14, 17, 27, 28: names of the browser or the phone that app code may not use. */
import ts from 'typescript';
import type { Problem } from '../../contracts/index.ts';
import { kindOf } from '../deps.ts';
import type { SourceView } from '../source.ts';
import { isValueUse, walk } from '../source.ts';
import { APP, at, type HouseRule } from './rule.ts';

/** every use of a global, with `window.` and `globalThis.` looked through */
function globals(file: SourceView): { name: string; member: string; node: ts.Node; called: boolean; made: boolean; args: number }[] {
  const out: ReturnType<typeof globals> = [];
  walk(file.sf, (n) => {
    if (!ts.isIdentifier(n) || !isValueUse(n) || !file.isGlobal(n)) return;
    let node: ts.Node = n;
    let name = n.text;
    if (/^(window|globalThis|self|global)$/.test(name) && ts.isPropertyAccessExpression(node.parent) && node.parent.expression === node) {
      node = node.parent;
      out.push({ name: 'window', member: '', node: n, called: false, made: false, args: 0 });
      name = (node as ts.PropertyAccessExpression).name.text;
    }
    const outer = node.parent;
    const member = ts.isPropertyAccessExpression(outer) && outer.expression === node ? outer.name.text : '';
    const made = ts.isNewExpression(outer) && outer.expression === node;
    const called = ts.isCallExpression(outer) && outer.expression === node;
    out.push({ name, member, node: n, called, made, args: made || called ? ((outer as ts.CallExpression).arguments?.length ?? 0) : 0 });
  });
  return out;
}

type Use = ReturnType<typeof globals>[number];
const rule = (id: string, what: string, covers: HouseRule['covers'], test: (u: Use, file: SourceView) => string | null): HouseRule => ({
  id, what, covers,
  find: (file): Problem[] => globals(file).flatMap((u) => {
    const why = test(u, file);
    return why ? [at(file, id, u.node, why)] : [];
  }),
});

const RANDOM_LIBS = /^(uuid|nanoid|ulid|expo-crypto|crypto|node:crypto)(\/|$)/;

export const globalRules: HouseRule[] = [
  rule('HR-10', 'a request not sent through server.<call>', APP, (u) => (/^(fetch|XMLHttpRequest|WebSocket|EventSource)$/.test(u.name) || (u.name === 'navigator' && u.member === 'sendBeacon') ? `${u.name} may not be used. Ask with server.<call> from "@runtime".` : null)),
  rule('HR-12', 'the machine clock', APP, (u, f) => {
    if (u.name === 'performance' && u.member === 'now') return 'performance.now() is the machine clock. Use clock.now() from "@runtime".';
    if (u.name !== 'Date') return null;
    const drawn = ['screen', 'kit'].includes(kindOf(f.path));
    const asksNow = u.member === 'now' || (u.made && u.args === 0) || (u.called && u.args === 0);
    if (!drawn && !asksNow) return null;
    return drawn ? 'Date may not be used here. Use clock.now(), clock.today() or format.day() from "@runtime".' : `The machine clock may not be used here. ${kindOf(f.path) === 'call' ? 'Use the `now` the handler gets.' : 'Take the moment as an argument.'}`;
  }),
  rule('HR-13', 'a timer outside the runtime', APP, (u) => (/^(setTimeout|setInterval|setImmediate|requestAnimationFrame|requestIdleCallback)$/.test(u.name) ? `${u.name} may not be used: tests cannot move it. Use clock.after() or clock.every() from "@runtime".` : null)),
  {
    id: 'HR-14', covers: APP, what: 'random values',
    find: (f) => [
      ...globals(f).filter((u) => (u.name === 'Math' && u.member === 'random') || (u.name === 'crypto' && u.member !== '')).map((u) => at(f, 'HR-14', u.node, `${u.name}.${u.member} may not be used. For a mark that stays the same for one try, use newMark() from "@runtime"; the store makes IDs.`)),
      ...f.sf.statements.filter((s): s is ts.ImportDeclaration => ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier) && RANDOM_LIBS.test(s.moduleSpecifier.text)).map((s) => at(f, 'HR-14', s, 'Random IDs may not be made here. Use newMark() from "@runtime"; the store makes IDs.')),
    ],
  },
  rule('HR-17', 'asking whether the app is under test', APP, (u) => {
    if (u.name === '__DEV__' || u.name === '__mde' || (u.name === 'process' && u.member === 'env')) return `${u.name}${u.member ? `.${u.member}` : ''} may not be asked. The app must behave the same everywhere.`;
    if (/^(window|document|navigator|localStorage|sessionStorage)$/.test(u.name) && u.member !== 'sendBeacon') return `${u.name} is only in a browser. Use "@runtime" (phone, shared, useInternet).`;
    return null;
  }),
  {
    id: 'HR-27', covers: ['screen', 'kit', 'call'], what: 'money or dates formatted by hand',
    find: (f) => {
      const out: Problem[] = [];
      walk(f.sf, (n) => {
        if (ts.isPropertyAccessExpression(n) && /^(toFixed|toPrecision|toLocale(String|DateString|TimeString))$/.test(n.name.text) && ts.isCallExpression(n.parent)) out.push(at(f, 'HR-27', n.name, `${n.name.text}() differs by phone. Use format.money(), format.day() or format.time() from "@runtime".`));
        if (ts.isIdentifier(n) && n.text === 'Intl' && isValueUse(n) && f.isGlobal(n)) out.push(at(f, 'HR-27', n, 'Intl differs by phone. Use format from "@runtime".'));
      });
      return out;
    },
  },
  rule('HR-28', 'console output', APP, (u) => (u.name === 'console' ? 'console may not be used. Use log from "@runtime", or remove it.' : null)),
];
