/** One screen: route, behaviour, layouts and test lines (design 2.5). Texts stay as the book wrote them. */
import type { ActionRecord, LayoutRecord, ScreenModel } from '../../contracts/index.ts';
import type { Book, BookAction, BookRoute, BookWorks } from '../book-schema.ts';
import { byKey, fieldType, jump, pairs, screensOf, type Scope } from './scope.ts';

export function screens(scope: Scope): Record<string, ScreenModel> {
  const wordAt = wordFinder(scope);
  return Object.fromEntries(scope.book.works.filter((w) => scope.built.has(w.id)).map((w) => {
    const route = scope.book.routes.find((r) => r.id === w.id)!;
    return [w.id, screen(scope, route, w, wordAt)];
  }));
}

/** `<route name>.<part>`, or that with `.label`; '' when the book has no text for it (design 2.14). */
function wordFinder(scope: Scope): (route: string, id: string) => string {
  const keys = new Set(scope.book.words.map((w) => w.key));
  return (route, id) => {
    const key = `${route}.${id.slice(id.indexOf('.') + 1)}`;
    return [key, `${key}.label`].find((k) => keys.has(k)) ?? '';
  };
}

function screen(scope: Scope, r: BookRoute, w: BookWorks, wordAt: (route: string, id: string) => string): ScreenModel {
  const { book } = scope;
  const brief = book.briefs.find((x) => x.id === w.id);
  const looks = book.screen_looks.find((x) => x.id === w.id);
  const layouts = looks?.layouts ?? [];
  return {
    id: w.id, name: r.name, title: brief?.name ?? r.name, path: r.path, group: '', family: brief?.family ?? w.kind, kind: w.kind,
    main: r.main_place > 0, job: w.job, first_question: w.first_question,
    needs: r.needs.map((x) => ({ name: x.name, type: fieldType(x.type), means: x.means, required: x.required })),
    who: r.who, sign_in: r.sign_in, not_allowed: r.not_allowed, when_missing: r.when_missing, back: r.back,
    after_leaving: r.after_leaving,
    opened_from: [...new Set(screensOf(scope, r.opened_from.map((x) => x.split('.')[0]!)))].filter((id) => id !== w.id),
    from_outside: r.from_outside, works_on: r.works_on, modes: byKey(w.modes, (m) => m.name, (m) => ({ when: m.when })),
    parts: byKey(w.parts, (p) => p.id, (p) => ({
      what: p.what, says: p.says, word: wordAt(r.name, p.id), sources: p.sources.map((x) => fullSource(scope, x)), format: p.format, missing: p.missing,
      longest: p.longest, modes: p.modes, in_place_of: p.in_place_of, rules: p.rules, by: 'book',
    })),
    inputs: byKey(w.inputs, (x) => x.id, (x) => ({
      label: x.label, word: wordAt(r.name, x.id), what: x.what, type: x.type, required: x.required, limits: x.limits,
      starts_as: x.starts_as, when_wrong: x.when_wrong, kept: x.kept, writes: x.writes, by: 'book',
    })),
    actions: byKey(w.actions, (a) => a.id, (a) => action(scope, a, wordAt(r.name, a.id))),
    moments: byKey(w.moments, (m) => m.id, (m) => ({
      moment: m.moment, happens: m.happens, says: m.says, can_do: m.can_do, question: m.question,
      leads_to: jump(scope, m.leads_to, m.id),
    })),
    order: { parts: w.parts.map((p) => p.id), inputs: w.inputs.map((x) => x.id), actions: w.actions.map((a) => a.id) },
    handover: w.handover.map((l) => l.text), reader_order: w.reader_order, for_everybody: w.for_everybody.map((l) => l.text),
    rules: [...new Set([...w.rules, ...(brief?.rules ?? [])])],
    layouts: byKey(layouts, (l) => l.id, (l) => layout(l, looks?.same_in_all ?? [])),
    ...chosen(layouts),
    tests: byKey(w.tests, (t) => t.id, (t) => ({ given: t.given, when: t.when, then: t.then, rules: t.rules })),
    still_open: w.still_open, by: 'book',
  };
}

function action(scope: Scope, a: BookAction, word: string): ActionRecord {
  const leads_to = jump(scope, a.leads_to, a.id);
  return {
    label: a.label, word, does: a.does, stands: a.stands,
    works_when: a.works_when.map((c) => ({ condition: c.condition, says_otherwise: c.says_otherwise })), call: a.operation,
    sends: byKey(a.sends, (x) => x.name, (x) => fullSource(scope, x.comes_from)), never: a.never, second_press: a.second_press, locked: a.locked,
    danger: a.danger, changes: a.changes, says: a.says, leads_to,
    other_ways: a.other_ways.map((o) => ({ leads_to: jump(scope, o.leads_to, a.id), when: o.when, hands_over: handed(scope, o.hands_over) }))
      .filter((o) => o.leads_to),
    hands_over: handed(scope, a.hands_over), back_from_there: a.back_from_there, reloads: a.reloads, empties: a.empties,
    failures: byKey(a.failures, (f) => f.id, (f) => ({
      code: f.code, mode: f.mode, kept: f.kept, says: f.says, next: f.next, leads_to: jump(scope, f.leads_to, f.id),
    })),
    no_internet: a.no_internet, answer_lost: a.answer_lost, others_see: a.others_see, by: 'book',
  };
}

/** The book writes `listChildren.next_task.title`; the model's field key is the whole path, `children.next_task.title`. */
function fullSource(scope: Scope, source: string): string {
  const [head = '', first = '', ...rest] = source.split('.');
  const parent = scope.book.operations.find((o) => o.name === head)?.outs.find((v) => v.name === first && v.of);
  const top = scope.book.operations.find((o) => o.name === head)?.outs.some((v) => v.name === first && !v.of);
  return parent && !top && rest.length ? [head, parent.of, first, ...rest].join('.') : source;
}

const handed = (scope: Scope, lines: string[]): Record<string, string> =>
  Object.fromEntries(Object.entries(pairs(lines)).map(([k, v]) => [k, fullSource(scope, v)]));

type BookLayout = Book['screen_looks'][number]['layouts'][number];

/**
 * The layout that is built: the one the book recommends, else its first. Where it offers several, the reason is kept with
 * it, from the book's own words; the art director or a wish of the user may choose another (`layout.set`).
 */
function chosen(layouts: BookLayout[]): Pick<ScreenModel, 'layout' | 'layout_why'> {
  const one = layouts.find((l) => l.recommended) ?? layouts[0];
  if (layouts.length < 2 || !one) return { layout: one?.id ?? '' };
  const because = one.recommended ? 'the book recommends it' : 'the book recommends none, so its first';
  return { layout: one.id, layout_why: one.good_when ? `${because}; good when: ${one.good_when}` : because };
}

function layout(l: BookLayout, same: string[]): LayoutRecord {
  const filled = (names: string[]) => [...new Set(names.filter(Boolean))];
  return {
    name: l.name, idea: l.idea, recommended: l.recommended, leads: l.leads, grouping: l.grouping, action_place: l.action_place,
    zones: l.zones.map((z) => ({
      name: z.name, from_percent: z.from_percent, to_percent: z.to_percent, stays: z.stays,
      parts: filled(z.parts.map((p) => p.part)), components: filled(z.parts.map((p) => p.component)),
    })),
    bar: l.bar, thumb: l.thumb, moves: l.moves.map((m) => ({ what: m.what, why: m.why, without_motion: m.without_motion })),
    moments: l.moments.map((m) => ({ moment: m.moment, looks: m.looks })), small_phone: l.small_phone, large_text: l.large_text,
    same_in_all: same, remembered_for: l.remembered_for,
    ...(l.good_when ? { good_when: l.good_when } : {}), ...(l.weak_when ? { weak_when: l.weak_when } : {}),
  };
}
