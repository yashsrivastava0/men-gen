/** Step 6, the book: does the code carry what the sheet lists? A code walk; the browser proves it later (design 7.3). */
import ts from 'typescript';
import type { AppModel, Problem, ScreenModel } from '../../contracts/index.ts';
import { screensNamed } from '../../core/index.ts';
import { fullId, kindOf, problem } from '../deps.ts';
import { idsIn, serverCall } from '../house/acting.ts';
import { isStringy, dotted, walk, type SourceView } from '../source.ts';

/** calls a screen may name: of its buttons, their reloads, and the heads of its sources (design 2.10) */
export function callsOfScreen(model: AppModel, s: ScreenModel): Set<string> {
  const out = new Set<string>();
  const add = (name: string) => { if (model.calls[name]) out.add(name); };
  const heads = (text: string) => add(text.split(/[.\s(]/)[0] ?? '');
  Object.values(s.actions).forEach((a) => { add(a.call); a.reloads.forEach(add); model.calls[a.call]?.reloads.forEach(add); Object.values(a.sends).forEach(heads); Object.values(a.hands_over).forEach(heads); });
  Object.values(s.parts).forEach((p) => p.sources.forEach(heads));
  Object.entries(model.calls).forEach(([name, c]) => { if (c.screens.includes(s.id)) out.add(name); });
  return out;
}
export function jumpsOfScreen(model: AppModel, s: ScreenModel): Set<string> {
  const ids = Object.values(s.actions).flatMap((a) => [a.leads_to, ...a.other_ways.map((w) => w.leads_to), ...Object.values(a.failures).map((f) => f.leads_to)]);
  ids.push(...Object.values(s.moments).map((m) => m.leads_to));
  return new Set([...ids.flatMap((id) => (model.screens[id] ? [model.screens[id].name] : [])), ...screensNamed(model.screens, s.when_missing).map((to) => to.name)]);
}

export function checkScreen(model: AppModel, screen: ScreenModel, files: SourceView[]): Problem[] {
  const main = `frontend/screens/${screen.id}/Screen.tsx`;
  const out: Problem[] = [];
  const texts = new Set<string>();
  const words = new Set<string>();
  const calls = new Set<string>();
  const allowed = callsOfScreen(model, screen);
  const jumps = jumpsOfScreen(model, screen);
  for (const f of files) walk(f.sf, (n) => {
    if (isStringy(n)) { texts.add(n.text.split(':')[0]!); words.add(n.text); }
    if (ts.isTemplateExpression(n)) texts.add(n.head.text.replace(/[:.]$/, ''));
    if (ts.isPropertyAccessExpression(n) && n.parent && !ts.isPropertyAccessExpression(n.parent)) texts.add(dotted(n).split('.').slice(-1)[0] ?? '');
    const call = serverCall(f, n);
    if (call) {
      calls.add(call);
      if (!model.calls[call]) out.push(problem('BK-call', f.path, f.line(n), `The app has no call "${call}". Use one of the sheet: ${[...allowed].sort().join(', ')}.`, { symbol: call }));
      else if (!allowed.has(call)) out.push(problem('BK-call', f.path, f.line(n), `The sheet of ${screen.id} does not name the call "${call}". Remove it, or ask with request.`, { symbol: call }));
    }
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'go' && n.name.text !== 'back' && f.importOf(n.expression)?.module === '@runtime') {
      const known = Object.values(model.screens).some((s) => s.name === n.name.text);
      if (known && !jumps.has(n.name.text)) out.push(problem('BK-jump', f.path, f.line(n), `The sheet of ${screen.id} has no way to "${n.name.text}". Its ways: ${[...jumps].sort().join(', ') || 'none'}.`, { symbol: n.name.text }));
    }
  });
  const missing = (what: string, id: string, word: string, more = '') => {
    if (!texts.has(id)) out.push(problem('BK-part', main, null, `${what} ${id} from the sheet is missing.${more} Draw it with testID="${id}".`, { symbol: id, screen: screen.id }));
    else if (word && ![...words].some((w) => w === word)) out.push(problem('BK-word', main, null, `${what} ${id} does not use its word. Use say('${word}').`, { symbol: id, screen: screen.id }));
  };
  for (const [k, p] of Object.entries(screen.parts)) missing('part', fullId(screen.id, k), p.word);
  for (const [k, i] of Object.entries(screen.inputs)) missing('input', fullId(screen.id, k), i.word);
  for (const [k, a] of Object.entries(screen.actions)) {
    const id = fullId(screen.id, k);
    missing('button', id, a.word);
    if (a.call && model.calls[a.call] && !calls.has(a.call)) out.push(problem('BK-call', main, null, `button ${id} should send ${a.call}, which the code never names. Use server.${a.call}.`, { symbol: id, screen: screen.id }));
  }
  return out;
}

const area = (path: string) => path.split('/').pop()!.replace(/\.[jt]sx?$/, '');

export function checkCall(model: AppModel, file: SourceView): Problem[] {
  const name = area(file.path);
  const call = model.calls[name];
  if (!call) return [];
  const out: Problem[] = [];
  const failed = new Set<string>();
  let opens = false; let firstWrite: ts.Node | null = null; let firstLook: ts.Node | null = null;
  walk(file.sf, (n) => {
    if (ts.isStringLiteral(n)) failed.add(n.text);
    if (!ts.isCallExpression(n)) return;
    const [head, member] = dotted(n.expression).split('.');
    if (head === 'handle' && isStringy(n.arguments[0] ?? n)) { opens = true; const said = (n.arguments[0] as ts.StringLiteral).text; if (said !== name) out.push(problem('BK-call', file.path, file.line(n), `This file is for ${name}, but handles "${said}". Correct the name.`, { symbol: name })); }
    if (head === 'tx' && /^(add|change|remove)$/.test(member ?? '')) firstWrite ??= n;
    if (/^fail$/.test(head ?? '')) firstLook ??= n;
  });
  if (!opens) out.push(problem('BK-call', file.path, 1, `${name} is not made with handle('${name}', …). Import handle from "@server".`, { symbol: name }));
  // an error the wrapper gives by itself needs no line (a broken server too: whatever the book calls its 500, runtime/server answers it);
  // others are returned, or named in a comment "impossible: <code>, why"
  const comments = file.comments().map((c) => c.text).join('\n');
  for (const code of Object.keys(call.errors)) {
    if (call.errors[code]!.status === 500 || /^(signed_out|not_valid|failed|not_allowed|already_exists)$/.test(code) || failed.has(code) || new RegExp(`impossible:[^\\n]*\\b${code}\\b`).test(comments)) continue;
    out.push(problem('BK-error', file.path, null, `${name} never answers "${code}" (${call.errors[code]!.when || 'named in the book'}). Return fail('${code}'), or write "// impossible: ${code}, <why>".`, { symbol: name, got: code }));
  }
  if (firstWrite && !call.writes) out.push(problem('BK-write', file.path, file.line(firstWrite), `${name} only reads, but this writes. Remove it.`, { symbol: name }));
  if (firstWrite && call.writes && call.sign_in && (call.whose || !call.who.length) && !usesMe(file)) // the wrapper checks the role; whose row it is, only the handler knows
    out.push(problem('BK-permission', file.path, file.line(firstWrite), `${name} writes without asking who calls. ${whoseRow(model, call)}`, { symbol: name }));
  else if (firstWrite && firstLook && Object.keys(call.errors).some((c) => /not_allowed|not_found|not_in/.test(c)) && (firstWrite as ts.Node).pos < (firstLook as ts.Node).pos) out.push(problem('BK-permission', file.path, file.line(firstWrite), `${name} writes before its first check. Check first, then write.`, { symbol: name }));
  return out;
}
/** In the words of the book: "any open order" of the staff is not "the caller's own", and a handler that asked for its own would lock the staff out. */
function whoseRow(model: AppModel, call: AppModel['calls'][string]): string {
  const own = 'Check with `me` that the row belongs to the caller first.';
  if (!call.whose || !call.who.length) return own;
  const roles = call.who.map((id) => model.roles[id]?.name ?? id);
  return `The book says whose rows it may touch: "${call.whose}". Check that with \`me\` first. If this is every row, and not the caller's own, check only \`me.role\` (${roles.join(' or ')}).`;
}
const usesMe = (file: SourceView): boolean => { let used = false; walk(file.sf, (n) => { if (ts.isIdentifier(n) && n.text === 'me') used = true; }); return used; };

/**
 * For code a model wrote: only a practice screen may be told its mode by the address (runtime/app/moving/stand-in.ts).
 * A real one that asked would pass its mode tests by construction.
 */
export function checkStandIn(file: SourceView): Problem[] {
  let asked: ts.Node | undefined;
  walk(file.sf, (n) => { if ((ts.isIdentifier(n) && n.text === 'useStandInMode') || (isStringy(n) && /stand_in_mode|moving\/stand-in/.test(n.text))) asked ??= n; });
  return asked ? [problem('BK-mode', file.path, file.line(asked), 'useStandInMode is for practice builds only. Take the mode of the screen from its data.', { symbol: 'useStandInMode' })] : [];
}

export function checkKit(model: AppModel, file: SourceView): Problem[] {
  const part = model.components[area(file.path)];
  if (!part || kindOf(file.path) !== 'kit') return [];
  const seen = new Set<string>();
  walk(file.sf, (n) => { if (ts.isIdentifier(n) || isStringy(n)) seen.add(n.text.toLowerCase().replace(/[\s_-]/g, '')); });
  return part.states.filter((s) => /^[\w-]+$/.test(s) && !/^(normal|default|rest|usual)$/i.test(s) && ![...seen].some((w) => w.includes(s.toLowerCase().replace(/[_-]/g, ''))))
    .map((s) => problem('BK-state', file.path, null, `${area(file.path)} has no "${s}" state, which the sheet lists. Draw it.`, { symbol: s }));
}
export { idsIn };
