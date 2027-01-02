/** What there is to check, one row for each thing of the book (design 7.11), and where each row stands. */
import type { AppModel, CheckService, CoverageState, ScreenModel, VerificationRecord } from '../contracts/index.ts';
import { fullId } from './deps.ts';
import { onlyByTouch, showsSaved } from './typed/index.ts';

export type ChecklistRow = ReturnType<CheckService['checklist']>[number];

const MONEY = /\b(prices?|pays?|paid|payments?|amounts?|refund\w*|charged?|fees?)\b|[€$£₹]/i;
const PERMISSION = /\b(not allowed|may not|only the|signed out|sign[- ]?in|permission|another (person|user)|not_allowed|signed_out)\b/i;
const SAVED = /\b(is saved|was saved|were saved|answer (got|is|was) lost|(second|other) phone|sent twice|still there)\b/i;

/** the book quotes a button's label */
const quotes = (text: string, label: string): boolean => Boolean(label) && [`“${label}”`, `"${label}"`].some((said) => text.includes(said));

/** the tags of design 7.6: a tagged line is a necessary test */
export function tagsOf(model: AppModel, screen: ScreenModel, line: ScreenModel['tests'][string]): string[] {
  const text = [line.given, line.when, line.then].join(' ');
  const rules = line.rules.map((r) => model.rules[r]).filter((r) => r !== undefined);
  const tags = new Set<string>();
  const used = Object.entries(screen.actions).filter(([, a]) => quotes(text, a.label));
  const first = screen.order.actions[0];
  if (used.some(([k]) => k === first)) tags.add('main action');
  if (used.some(([, a]) => !a.call)) tags.add('no server call');
  if (used.some(([, a]) => model.calls[a.call]?.writes)) tags.add('saved data');
  if (MONEY.test(text) || used.some(([, a]) => Object.values(model.calls[a.call]?.in ?? {}).some((f) => f.type === 'money')) || rules.some((r) => MONEY.test(r.text))) tags.add('money');
  if (PERMISSION.test(text) || rules.some((r) => PERMISSION.test(r.text))) tags.add('permission');
  if (SAVED.test(text)) tags.add('saved data');
  if (rules.some((r) => r.formula)) tags.add('worked out on screen');
  return [...tags].sort();
}

const NEVER_SKIPPED = ['money', 'permission', 'no server call', 'worked out on screen'];

/**
 * What the test writer of a screen may not leave out (design 7.6): every line with one of these tags, and where no line
 * covers it, the button that calls no server and the rule whose value the screen shows.
 */
export function neededTests(model: AppModel, screen: ScreenModel): { id: string; why: string }[] {
  const lines = Object.entries(screen.tests).filter(([, t]) => !t.replaced_by);
  const out = lines.flatMap(([k, t]) => {
    const why = tagsOf(model, screen, t).filter((tag) => NEVER_SKIPPED.includes(tag));
    return why.length ? [{ id: fullId(screen.id, k), why: why.join(', ') }] : [];
  });
  for (const [k, a] of Object.entries(screen.actions)) {
    if (!a.call && !lines.some(([, t]) => quotes(`${t.given} ${t.when} ${t.then}`, a.label))) out.push({ id: fullId(screen.id, k), why: 'a button with no server call' });
  }
  for (const rule of new Set(Object.values(screen.parts).flatMap((p) => p.rules))) {
    if (model.rules[rule]?.formula && !lines.some(([, t]) => t.rules.includes(rule))) out.push({ id: rule, why: 'a value this rule works out on the screen' });
  }
  return out;
}

/** The buttons that stand in every row of a list: their ID goes with the ID of the item. */
export const rowButtons = (screen: ScreenModel): string[] => Object.entries(screen.actions).filter(([, a]) => /\b(each|every) (row|card|line|item)\b/i.test(a.stands)).map(([k]) => fullId(screen.id, k));

/**
 * The buttons that send something and stand on the screen only while the saved data is so (an order that is ready): the
 * checks of them find them in no other world, so each needs its own. The file has the button's name.
 */
export function seldomButtons(screen: ScreenModel): { key: string; label: string; when: string }[] {
  return Object.entries(screen.actions).flatMap(([k, a]) => {
    const when = a.works_when.filter((w) => !w.says_otherwise).map((w) => w.condition).join('; ');
    return a.call && when && /\bonly (while|when|if|for|after|until|before)\b/i.test(a.stands) ? [{ key: fullId(screen.id, k).slice(screen.id.length + 1), label: a.label, when }] : [];
  });
}

/**
 * What the test writer of a screen is asked to write, and no more: the lines it may not leave out, every other tagged
 * line (design 7.6), and the starting states the checks made by code open by name (checks/typed).
 */
export function testsFor(model: AppModel, screenId: string): { tests: { id: string; why: string }[]; worlds: { name: string; why: string }[]; rows: string[] } {
  const s = model.screens[screenId]!;
  const tests = neededTests(model, s);
  const named = new Set(tests.map((t) => t.id));
  const lines = Object.entries(s.tests).filter(([, t]) => !t.replaced_by);
  for (const [k, line] of lines) {
    const id = fullId(s.id, k);
    const tags = tagsOf(model, s, line);
    if (!named.has(id) && tags.length) tests.push({ id, why: tags.join(', ') });
  }
  if (!tests.length && lines.length) tests.push({ id: fullId(s.id, lines[0]![0]), why: 'the screen has no other' });
  const byTouch = new Set(Object.keys(s.modes).filter((mode) => onlyByTouch(model, screenId, mode)));
  for (const mode of [...byTouch].sort()) tests.push({ id: `${s.id}.mode.${mode}`, why: `only a touch brings this mode, so no starting state of its own: ${s.modes[mode]!.when}` });
  const worlds = new Map<string, string>();
  if (s.needs.some((n) => n.required)) worlds.set('typical', `the everyday world, with ${s.needs.map((n) => n.name).join(', ')} under route.values`);
  else if (tests.length) worlds.set('typical', 'the everyday world, which the tests above load');
  for (const [mode, m] of Object.entries(s.modes).sort()) if (!byTouch.has(mode)) worlds.set(mode, `the mode: ${m.when}`);
  for (const b of seldomButtons(s)) if (!worlds.has(b.key)) worlds.set(b.key, `"${b.label}" stands on the screen: ${b.when}`);
  if (showsSaved(model, screenId)) worlds.set('second', 'other or changed rows, so that the screen shows something else');
  if (!worlds.size) worlds.set('typical', 'the everyday world');
  return { tests, worlds: [...worlds].map(([name, why]) => ({ name, why })), rows: rowButtons(s) };
}

export function checklist(model: AppModel): ChecklistRow[] {
  const rows: ChecklistRow[] = [];
  const add = (item: string, screen: string | null, kind: string, text: string, tags: string[] = [], needed = true) => rows.push({ item, screen, kind, tags, needed, text });
  for (const s of Object.values(model.screens)) {
    for (const [k, m] of Object.entries(s.modes)) add(`${s.id}.mode.${k}`, s.id, 'mode', m.when);
    for (const [k, p] of Object.entries(s.parts)) add(fullId(s.id, k), s.id, 'part', p.what);
    for (const [k, i] of Object.entries(s.inputs)) add(fullId(s.id, k), s.id, 'input', i.label || i.what);
    for (const [k, a] of Object.entries(s.actions)) {
      const id = fullId(s.id, k);
      add(id, s.id, 'button', a.label || a.does, a.call ? [] : ['no server call']);
      for (const [f, rec] of Object.entries(a.failures)) add(fullId(id, f), s.id, 'failure', rec.says || `book gap: no words for ${rec.code || f}`, [], Boolean(rec.says || rec.leads_to));
      for (const to of new Set([a.leads_to, ...a.other_ways.map((w) => w.leads_to)].filter((t) => model.screens[t]))) add(`${id}->${to}`, s.id, 'jump', `opens ${model.screens[to]!.title}`);
    }
    for (const [k, m] of Object.entries(s.moments)) add(fullId(s.id, k), s.id, 'moment', m.happens || m.moment, [], false);
    for (const [k, t] of Object.entries(s.tests)) {
      const tags = tagsOf(model, s, t);
      add(fullId(s.id, k), s.id, 'test line', `${t.given} ${t.when} ${t.then}`.trim(), tags, tags.length > 0 && !t.replaced_by);
    }
  }
  for (const [name, c] of Object.entries(model.calls)) for (const [code, e] of Object.entries(c.errors)) add(`${name}.${code}`, null, 'call error', e.when);
  for (const [id, j] of Object.entries(model.journeys)) j.done_when.forEach((d) => add(fullId(id, d.id), null, 'journey line', d.text, ['main journey']));
  return rows.sort((a, b) => (a.item < b.item ? -1 : a.item > b.item ? 1 : a.kind < b.kind ? -1 : 1));
}

/** Where a row stands: only a result on today's fingerprint counts as passed. */
export function coverageOf(row: ChecklistRow, records: VerificationRecord[], today: Record<string, string>, o: { waiting?: Set<string>; blocked?: Set<string> } = {}): CoverageState {
  if (o.blocked?.has(row.item)) return 'blocked';
  if (o.waiting?.has(row.item)) return 'waiting';
  const mine = records.filter((r) => r.item === row.item);
  if (!mine.length) return 'not-run';
  const newest = new Map<string, VerificationRecord>();
  for (const r of mine) if (!newest.has(r.check) || newest.get(r.check)!.at <= r.at) newest.set(r.check, r);
  const last = [...newest.values()];
  if (last.some((r) => r.screen && today[r.screen] !== undefined && today[r.screen] !== r.fingerprint)) return 'stale';
  if (last.some((r) => r.verdict === 'fail')) return 'failed';
  if (last.some((r) => r.unsteady)) return 'unsteady';
  return last.some((r) => r.verdict === 'did-not-run') ? 'not-run' : 'passed';
}
