/**
 * The named operations that turn the app as it is (`now`) into what it should be (`want`). What has no operation is not
 * guessed at here: the caller sees it, because the result does not carry it.
 */
import type { AppModel, DemoRow, ModelOp, ModelOpName, ScreenModel } from '../../contracts/index.ts';
import { same } from './merge.ts';

export type View = Omit<AppModel, 'demo'> & { demo: { rows: Record<string, DemoRow>; recipes: AppModel['demo']['recipes'] } };
type Row = Record<string, unknown>;

const WHY = 'the new plan';
const op = (name: ModelOpName, args: Row): ModelOp => ({ op: name, ...args, why: WHY });
const has = (o: object): boolean => Object.keys(o).length > 0;
const changed = (was: object, want: object, skip: string[] = []): Row =>
  Object.fromEntries(Object.entries(want).filter(([k, v]) => !skip.includes(k) && !same((was as Row)[k], v)));
const without = (o: object, keys: string[]): Row => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const inOrder = <T>(records: Record<string, T>, order: string[]): Record<string, T> =>
  Object.fromEntries([...order, ...Object.keys(records).filter((k) => !order.includes(k))].filter((k) => k in records).map((k) => [k, records[k]!]));

function each<T>(was: Record<string, T>, want: Record<string, T>, o: { add?(k: string, v: T): void; change?(k: string, was: T, v: T): void; remove?(k: string, was: T): void }): void {
  for (const [k, v] of Object.entries(want)) {
    if (!(k in was)) o.add?.(k, v);
    else if (!same(was[k], v)) o.change?.(k, was[k]!, v);
  }
  for (const [k, v] of Object.entries(was)) if (!(k in want)) o.remove?.(k, v);
}

/** what belongs to a screen and has operations of its own */
const INSIDE = ['modes', 'parts', 'inputs', 'actions', 'moments', 'order', 'layouts', 'layout', 'layout_why', 'tests'];
const ELEMENTS = [['mode', 'modes'], ['part', 'parts'], ['input', 'inputs'], ['button', 'actions'], ['moment', 'moments']] as const;
const bare = (id: string) => ({ modes: {}, parts: {}, inputs: {}, actions: {}, moments: {}, order: { parts: [], inputs: [], actions: [] }, layouts: { [`${id}.layout.A`]: {} }, layout: `${id}.layout.A`, tests: {} }) as unknown as ScreenModel;

export function opsBetween(now: View, want: View): ModelOp[] {
  const data: ModelOp[] = [];
  const screens: ModelOp[] = [];
  const words: ModelOp[] = [];
  const inside: ModelOp[] = [];
  const late: ModelOp[] = [];
  const gone: ModelOp[] = [];
  const langs = want.app.languages;
  const main = langs[0]!;
  const textOf = (key: string, fallback = '') => Object.fromEntries(langs.map((l) => [l, want.words[l]?.[key]?.text ?? (l === main ? fallback : '')]));

  const facts = changed(now.app, want.app, ['languages']);
  if (has(facts)) data.push(op('app.set', facts));

  each(now.things, want.things, {
    add: (name, t) => data.push(op('thing.add', { thing: { name, ...without(t, ['fields', 'field_order']), fields: Object.values(inOrder(t.fields, t.field_order)) } })),
    change: (name, was, t) => {
      const store = without(changed(was, t), ['id', 'label', 'means', 'whose', 'how_many', 'fields', 'field_order']);
      if (has(store)) data.push(op('state.set', { thing: name, ...store }));
      each(was.fields, inOrder(t.fields, t.field_order), {
        add: (field, f) => {
          // rows that are there need a value for a required field; the demo rows of the plan overwrite it afterwards
          const fill = f.required ? Object.values(want.demo.rows).find((r) => r.thing === name && r.values[field] !== undefined)?.values[field] : undefined;
          data.push(op('field.add', { thing: name, field: f, ...(fill === undefined ? {} : { fill }) }));
        },
        change: (field, old, f) => data.push(op('field.change', { thing: name, field, set: changed(old, f, ['name']) })),
        remove: (field) => gone.push(op('field.remove', { thing: name, field })),
      });
    },
    remove: (name) => gone.push(op('thing.remove', { thing: name })),
  });
  each(now.rules, want.rules, {
    add: (id, r) => data.push(op('rule.add', { id, text: r.text, set: without(r, ['text']) })),
    change: (id, was, r) => data.push(op('rule.change', { rule: id, set: changed(was, r) })),
    remove: (id) => gone.push(op('rule.remove', { rule: id })),
  });
  each(now.shared, want.shared, {
    add: (name, s) => data.push(op('shared.add', { name, id: s.id, means: s.means, fields: inOrder(s.fields, s.field_order), set: without(s, ['id', 'means', 'fields', 'field_order']) })),
    change: (name, was, s) => data.push(op('shared.change', { name, set: changed(was, s, ['id', 'fields', 'field_order']), fields: changed(was.fields, s.fields), drop: Object.keys(was.fields).filter((f) => !(f in s.fields)) })),
    remove: (name) => gone.push(op('shared.remove', { name })),
  });
  each(now.calls, want.calls, {
    add: (name, c) => data.push(op('call.add', {
      name, id: c.id, method: c.method, path: c.path, does: c.does, in: inOrder(c.in, c.in_order), out: inOrder(c.out, c.out_order), errors: c.errors,
      set: without(c, ['id', 'method', 'path', 'does', 'in', 'in_order', 'out', 'out_order', 'errors']),
    })),
    change: (name, was, c) => data.push(op('call.change', {
      call: name, set: changed(was, c, ['id', 'in', 'in_order', 'out', 'out_order', 'errors']), in: changed(was.in, c.in), out: changed(was.out, c.out), errors: changed(was.errors, c.errors),
      drop: (['in', 'out', 'errors'] as const).flatMap((side) => Object.keys(was[side]).filter((k) => !(k in c[side])).map((k) => `${side}.${k}`)),
    })),
    remove: (name) => gone.push(op('call.remove', { call: name })),
  });

  const insideOf = (screen: string, was: ScreenModel, s: ScreenModel) => {
    for (const [kind, home] of ELEMENTS) {
      const order: string[] = home === 'modes' || home === 'moments' ? [] : s.order[home];
      const failures = (name: string, old: Row, more: Row) => each(old as Record<string, object>, more as Record<string, object>, {
        add: (f, x) => inside.push(op('element.add', { screen, kind: 'failure', button: name, name: f, set: x })),
        change: (f, o, x) => inside.push(op('element.change', { screen, kind: 'failure', button: name, name: f, set: changed(o, x) })),
        remove: (f) => gone.push(op('element.remove', { screen, kind: 'failure', button: name, name: f })),
      });
      each(was[home] as Record<string, Row>, inOrder(s[home] as Record<string, Row>, order), {
        add: (name, e) => {
          const before = order[order.indexOf(name) - 1];
          inside.push(op('element.add', { screen, kind, name, set: without(e, ['failures']), ...(before ? { after: before } : {}) }));
          if (kind === 'button') failures(name, {}, e['failures'] as Row);
        },
        change: (name, old, e) => {
          const set = changed(old, e, ['failures']);
          if (has(set)) inside.push(op('element.change', { screen, kind, name, set }));
          if (kind === 'button') failures(name, old['failures'] as Row, e['failures'] as Row);
        },
        remove: (name) => gone.push(op('element.remove', { screen, kind, name })),
      });
    }
    for (const [name, layout] of Object.entries(s.layouts)) {
      const set = changed(was.layouts[name] ?? {}, layout);
      if (has(set)) inside.push(op('layout.set', { screen, layout: name, set }));
    }
    if (was.layout !== s.layout) inside.push(op('layout.set', { screen, choose: s.layout }));
    for (const [id, t] of Object.entries(s.tests)) {
      const line = { screen, given: t.given, when: t.when, then: t.then, rules: t.rules };
      if (!was.tests[id]) inside.push(op('test_line.add', { id, ...line }));
      else if (!same(was.tests[id], t)) inside.push(op('test_line.replace', { line: id, ...line }));
    }
  };
  each(now.screens, want.screens, {
    add: (id, s) => {
      screens.push(op('screen.add', { screen: without(s, INSIDE) }));
      insideOf(id, bare(id), s);
    },
    change: (id, was, s) => {
      const set = changed(was, s, [...INSIDE, 'id', 'name']);
      if (has(set)) screens.push(op('screen.change', { screen: id, set }));
      insideOf(id, was, s);
    },
    remove: (id) => gone.push(op('screen.remove', { screen: id })),
  });

  // message.set writes the word of a new message itself
  const ofMessages = new Set(Object.entries(want.messages).filter(([id]) => !(id in now.messages)).map(([, m]) => m.text_key));
  for (const [key, word] of Object.entries(want.words[main] ?? {})) {
    if (!now.words[main]?.[key]) {
      if (!ofMessages.has(key)) words.push(op('word.add', { key, text: textOf(key), at: word.at }));
      continue;
    }
    const differs = langs.filter((l) => want.words[l]?.[key] && now.words[l]?.[key]?.text !== want.words[l]![key]!.text);
    if (differs.length) words.push(op('word.set_text', { key, text: Object.fromEntries(differs.map((l) => [l, want.words[l]![key]!.text])) }));
  }
  for (const key of Object.keys(now.words[main] ?? {})) if (!want.words[main]?.[key]) gone.push(op('word.remove', { key }));

  each(now.roles, want.roles, {
    change: (role, was, r) => {
      const set = changed(was, r, ['name', 'who']);
      if (has(set)) late.push(op('app.set', { role, ...set }));
    },
  });
  each(now.journeys, want.journeys, {
    add: (id, j) => late.push(op('journey.set', { id, set: j })),
    change: (id, was, j) => late.push(op('journey.set', { journey: id, set: changed(was, j) })),
    remove: (journey) => gone.push(op('journey.remove', { journey })),
  });
  each(now.messages, want.messages, {
    add: (id, m) => late.push(op('message.set', { id, text: textOf(m.text_key, m.text), set: without(m, ['text', 'text_key']) })),
    change: (id, was, m) => {
      const set = changed(was, m, ['text', 'text_key']);
      if (has(set)) late.push(op('message.set', { message: id, set }));
    },
    remove: (message) => gone.push(op('message.remove', { message })),
  });
  each(now.phone, want.phone, {
    add: (ability, p) => late.push(op('phone.set', { ability, set: p })),
    change: (ability, was, p) => late.push(op('phone.set', { ability, set: changed(was, p) })),
    remove: (ability) => gone.push(op('phone.remove', { ability })),
  });
  const row = (_: string, r: DemoRow) => late.push(op('demo.set_row', { thing: r.thing, set: r.set, values: r.values }));
  each(now.demo.rows, want.demo.rows, {
    add: row,
    change: (k, _was, r) => row(k, r),
    remove: (_, r) => { if (typeof r.values['id'] === 'string') gone.push(op('demo.remove', { thing: r.thing, set: r.set, id: r.values['id'] })); },
  });
  const recipe = (thing: string, r: object) => late.push(op('demo.set_recipe', { thing, ...r }));
  each(now.demo.recipes, want.demo.recipes, { add: recipe, change: (k, _was, r) => recipe(k, r) });

  if (!same(now.look, want.look)) {
    const [a, b] = [now.look, want.look];
    const some = Object.fromEntries(Object.entries({
      colours: changed(a.colours, b.colours), parts: changed(a.parts, b.parts), patterns: changed(a.patterns, b.patterns),
      navigation: changed(a.navigation, b.navigation), motion: b.motion.filter((m) => !a.motion.some((x) => same(x, m))),
      drop_colours: Object.keys(a.colours).filter((role) => !(role in b.colours)),
    }).filter(([, v]) => has(v as object)));
    late.push(op('look.set', { ...changed(a, b, ['colours', 'motion', 'parts', 'patterns', 'navigation']), ...some }));
  }
  return [...data, ...screens, ...words, ...inside, ...late, ...gone];
}
