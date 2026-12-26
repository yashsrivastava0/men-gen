/** B7 to B13: every jump, call and source of a written screen leads somewhere. */
import type { IntakeItem } from '../../contracts/index.ts';
import type { Book, BookAction, BookCall } from '../book-schema.ts';
import { item, twice } from './item.ts';

const AGAIN = 'Let agent 3 mend these places.';
const keyOf = (pair: string): string => pair.split('=')[0]!.trim();

export function checkLinks(book: Book): IntakeItem[] {
  const routes = new Map(book.routes.map((r) => [r.id, r]));
  const calls = new Map(book.operations.map((o) => [o.name, o]));
  const actions = new Set(book.works.flatMap((w) => w.actions).map((a) => a.id));
  const everywhere = new Set(book.everywhere.map((l) => l.topic));
  const lost: string[] = [];
  const unsent: string[] = [];
  const unsentElsewhere: string[] = [];
  const wrongCalls: string[] = [];
  const silent: string[] = [];
  const noSource: string[] = [];
  const go = (at: string, to: string) => { if (to && !routes.has(to)) lost.push(`${at} -> ${to}`); };
  const needs = (to: string) => (routes.get(to)?.needs ?? []).filter((n) => n.required).map((n) => n.name);
  const lacks = (to: string, handed: string[]) => needs(to).filter((n) => !handed.some((h) => keyOf(h).split('.').at(-1) === n));

  const checkCall = (a: BookAction, call: BookCall) => {
    const sent = a.sends.map((x) => x.name);
    const known = new Set(call.ins.map((v) => (v.of ? `${v.of}.${v.name}` : v.name)));
    for (const v of call.ins) {
      if (v.of || !v.required) continue;
      if (!sent.some((x) => x === v.name || x.startsWith(`${v.name}.`))) wrongCalls.push(`${a.id}: ${call.name} needs ${v.name}`);
    }
    sent.filter((x) => !known.has(x)).forEach((x) => wrongCalls.push(`${a.id}: ${call.name} does not know ${x}`));
    const answered = new Set(a.failures.map((f) => f.code));
    call.errors.filter((e) => !answered.has(e.code) && !everywhere.has(e.code)).forEach((e) => silent.push(`${a.id}: ${e.code}`));
  };

  for (const w of book.works) {
    const source = (at: string, text: string) => { if (!sourceKnown(book, text, w.id)) noSource.push(`${at}: ${text}`); };
    w.moments.forEach((m) => go(m.id, m.leads_to));
    w.parts.forEach((p) => p.sources.forEach((x) => source(p.id, x)));
    for (const a of w.actions) {
      for (const way of [{ leads_to: a.leads_to, hands_over: a.hands_over }, ...a.other_ways]) {
        go(a.id, way.leads_to);
        lacks(way.leads_to, [...way.hands_over, ...a.hands_over]).forEach((n) => unsent.push(`${a.id} -> ${way.leads_to}: ${n}`));
      }
      for (const f of a.failures) {
        go(f.id, f.leads_to);
        lacks(f.leads_to, []).forEach((n) => unsentElsewhere.push(`${f.id} -> ${f.leads_to}: ${n}`));
      }
      a.sends.forEach((x) => source(a.id, x.comes_from));
      const call = calls.get(a.operation);
      if (call) checkCall(a, call);
      else if (a.operation) wrongCalls.push(`${a.id}: ${a.operation} is no call`);
    }
  }
  for (const m of book.messages) {
    go(m.id, m.opens);
    lacks(m.opens, m.with_values).forEach((n) => unsentElsewhere.push(`${m.id} -> ${m.opens}: ${n}`));
  }
  const built = new Set(book.works.map((w) => w.id));
  for (const p of book.paths) {
    p.steps.forEach((s) => {
      go(p.id, s.screen);
      if (s.action && built.has(s.screen) && !actions.has(s.action)) lost.push(`${p.id} -> ${s.action}`);
    });
    p.branches.forEach((b) => go(b.id, b.leads_to));
  }
  for (const o of book.operations) {
    for (const [, name] of o.path.matchAll(/\{(\w+)\}/g)) {
      if (!o.ins.some((v) => v.name === name)) wrongCalls.push(`${o.name}: ${name} of the path is no input`);
    }
  }
  return [
    item('B7', 'block', lost, 'Some buttons, messages or journeys lead to a screen that does not exist.', AGAIN, 'Every jump lands.'),
    item('B8', 'block', unsent, 'Some buttons open a screen without a value it needs.', AGAIN, 'Every button hands over what the next screen needs.'),
    item('B9', 'warn', unsentElsewhere, 'Some failures or messages open a screen without a value it needs.',
      'Nothing: the screen worker passes the value the page holds.', 'Failures and messages hand over what is needed.'),
    item('B10', 'block', wrongCalls, 'Some buttons do not fit the server call they name.', AGAIN, 'Every button fits its server call.'),
    item('B11', 'warn', silent, 'Some server errors have no own text. The general one is shown.', 'Nothing, or add the texts in agent 3.', 'Every server error has a text.'),
    item('B12', 'block', noSource, 'Some values come from a place that does not exist.', AGAIN, 'Every value has a source.'),
  ];
}

function sourceKnown(book: Book, source: string, screen: string): boolean {
  const [head, first] = source.split('.');
  if (head === 'fixed' || head === 'phone') return true;
  if (head === 'typed') return !first || !!book.works.find((w) => w.id === screen)?.inputs.some((x) => x.id === `${screen}.${first}`);
  if (head === 'route') return !first || !!book.routes.find((r) => r.id === screen)?.needs.some((n) => n.name === first);
  const shared = book.shared.find((x) => x.name === head);
  if (shared) return !first || shared.fields.some((f) => f.name === first);
  const call = book.operations.find((o) => o.name === head);
  return !!call && (!first || call.outs.some((v) => v.name === first));
}

const SAFE = /^[A-Za-z_][A-Za-z0-9_]*$/;
export function checkNames(book: Book): IntakeItem[] {
  const lower = (names: string[]) => twice(names.map((n) => n.toLowerCase()));
  const paths = twice(book.routes.map((r) => r.path.replace(/:\w+/g, ':x'))).map((p) => `the path ${p} stands twice`);
  const sets = [book.routes.map((r) => r.name), book.operations.map((o) => o.name), book.things.map((t) => t.name),
    book.shared.map((x) => x.name), book.components.map((c) => c.name)];
  const unsafe = [...sets.flat(), ...book.things.flatMap((t) => t.fields.map((f) => f.name))].filter((n) => !SAFE.test(n)).map((n) => `${n} is no name for code`);
  return [item('B18', 'block', [...paths, ...unsafe, ...sets.flatMap(lower).map((n) => `${n} stands twice`)],
    'Some paths or names cannot be used in code.', AGAIN, 'Paths and names can be used in code.')];
}
