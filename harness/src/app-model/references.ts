/** Walks every reference inside the app model once. Checks, "who uses this" and the impact report all read this list. */
import type { AppModel, ScreenModel } from '../contracts/index.ts';

export type RefKind =
  | 'screen' | 'group' | 'thing' | 'field' | 'call' | 'call_in' | 'call_out' | 'call_error' | 'shared' | 'shared_field' | 'rule'
  | 'message' | 'word' | 'component' | 'element' | 'mode' | 'layout' | 'asset' | 'role';

export interface Reference {
  kind: RefKind;
  to: string; // the record meant: Task, Task.title, listTasks, SCR-006.done …
  from: string; // the record that holds the reference
  at: string; // where in it, in plain words
  screen: string; // the screen that holds it, or ''
}

export const SCREEN_ID = /^SCR-[A-Z]?\d+$/;
const FREE_SOURCES = new Set(['fixed', 'typed', 'route', 'phone', '']);

export function elementsOf(screen: ScreenModel): Set<string> {
  const failures = Object.values(screen.actions).flatMap((a) => Object.keys(a.failures));
  return new Set([...Object.keys(screen.parts), ...Object.keys(screen.inputs), ...Object.keys(screen.actions), ...Object.keys(screen.moments), ...failures]);
}

export function referencesOf(model: AppModel): Reference[] {
  const found: Reference[] = [];
  const add = (kind: RefKind, to: string | null, from: string, at: string, screen = '') => {
    if (to) found.push({ kind, to, from, at, screen });
  };
  const roleNames = new Set(Object.values(model.roles).map((r) => r.name));

  /** "listTasks.tasks.title", "task_draft.title", "typed.title", "fixed", "phone.clock" */
  const source = (value: string, from: string, at: string, screen: string) => {
    const [head = '', ...rest] = value.split('.');
    if (FREE_SOURCES.has(head) || !/^[A-Za-z_]\w*$/.test(head)) return;
    if (model.calls[head]) {
      add('call', head, from, at, screen);
      if (rest.length) add('call_out', `${head}.${rest.join('.')}`, from, at, screen);
    } else if (model.shared[head]) {
      add('shared', head, from, at, screen);
      if (rest.length) add('shared_field', `${head}.${rest[0]}`, from, at, screen);
    } else if (rest.length) add('call', head, from, at, screen);
  };
  /** what a jump hands over: the value side is a source, a dotted key is a shared value */
  const hands = (values: Record<string, string>, from: string, at: string, screen: string) => {
    for (const [key, value] of Object.entries(values)) {
      source(value, from, `${at} (${key})`, screen);
      if (key.includes('.')) source(key, from, at, screen);
    }
  };

  for (const [id, r] of Object.entries(model.roles)) {
    add('screen', r.first_screen, id, 'first_screen');
    r.main_places.forEach((p) => add('screen', p, id, 'main_places'));
  }
  for (const [id, g] of Object.entries(model.groups)) {
    add('screen', g.root, id, 'root');
    g.screens.forEach((p) => add('screen', p, id, 'screens'));
  }
  for (const [id, j] of Object.entries(model.journeys)) {
    j.steps.forEach((step, i) => {
      add('screen', step.screen, id, `step ${i + 1}`);
      if (/^SCR-[A-Z]?\d+\./.test(step.action)) add('element', step.action, id, `step ${i + 1}`);
    });
    j.branches.forEach((b) => { if (SCREEN_ID.test(b.leads_to)) add('screen', b.leads_to, id, `branch ${b.id}`); });
  }
  for (const [name, t] of Object.entries(model.things)) {
    for (const [field, f] of Object.entries(t.fields)) add('thing', f.refers_to, `${name}.${field}`, 'refers_to');
    t.unique.forEach((u) => u.fields.forEach((f) => add('field', `${name}.${f}`, name, 'unique')));
    t.moves.forEach((m) => { if (/^MSG-/.test(m.message)) add('message', m.message, name, `move ${m.id}`); });
    t.screens.forEach((p) => add('screen', p, name, 'screens'));
  }
  for (const [name, c] of Object.entries(model.calls)) {
    for (const side of ['in', 'out'] as const) {
      for (const [field, f] of Object.entries(c[side])) {
        const [thing = '', ...rest] = f.ref.split('.');
        if (model.things[thing] || (rest.length && /^[A-Z]/.test(thing))) {
          add('thing', thing, name, `${side}.${field}`);
          if (rest.length) add('field', `${thing}.${rest[0]}`, name, `${side}.${field}`);
        }
        if (f.of) add(side === 'in' ? 'call_in' : 'call_out', `${name}.${f.of}`, name, `${side}.${field}.of`);
        if (f.with_error) add('call_error', `${name}.${f.with_error}`, name, `${side}.${field}.with_error`);
      }
    }
    c.reloads.forEach((r) => add('call', r, name, 'reloads'));
    c.screens.forEach((p) => add('screen', p, name, 'screens'));
    if (c.repeat === 'key') add('call_in', `${name}.${c.key_field || '(no key_field)'}`, name, 'key_field');
    for (const m of c.path.matchAll(/\{([^}]+)\}/g)) add('call_in', `${name}.${m[1]}`, name, 'path');
  }
  for (const [name, sh] of Object.entries(model.shared)) {
    for (const [field, f] of Object.entries(sh.fields)) add('thing', f.refers_to, name, `fields.${field}`);
    for (const key of ['written_by', 'read_by', 'reload_after', 'emptied_when'] as const) {
      sh[key].forEach((v) => {
        if (SCREEN_ID.test(v)) add('screen', v, name, key);
        else if (/^SCR-[A-Z]?\d+\.\w+$/.test(v)) add('element', v, name, key);
        else if (model.calls[v]) add('call', v, name, key);
      });
    }
  }
  for (const [id, r] of Object.entries(model.rules)) {
    r.screens.forEach((p) => add('screen', p, id, 'screens'));
    r.calls.forEach((c) => add('call', c, id, 'calls'));
  }
  for (const [id, m] of Object.entries(model.messages)) {
    add('word', m.text_key, id, 'text_key');
    if (SCREEN_ID.test(m.opens)) add('screen', m.opens, id, 'opens');
  }
  for (const [name, p] of Object.entries(model.phone)) p.screens.forEach((id) => add('screen', id, name, 'screens'));
  for (const words of Object.values(model.words)) {
    for (const [key, w] of Object.entries(words)) {
      if (SCREEN_ID.test(w.at)) add('screen', w.at, `word ${key}`, 'at');
      else if (/^SCR-[A-Z]?\d+\./.test(w.at)) add('element', w.at, `word ${key}`, 'at');
    }
  }
  for (const [role, places] of Object.entries(model.look.navigation.places)) {
    if (!roleNames.has(role)) add('role', role, 'look', 'navigation.places');
    places.forEach((p) => add('screen', p, 'look', 'navigation.places'));
  }
  model.look.navigation.bar_on.forEach((p) => add('screen', p, 'look', 'navigation.bar_on'));
  model.look.chosen_assets.forEach((a) => add('asset', a, 'look', 'chosen_assets'));
  for (const [name, c] of Object.entries(model.components)) c.used_on.forEach((p) => add('screen', p, name, 'used_on'));
  model.demo.rows.forEach((row, i) => add('thing', row.thing, `demo row ${i + 1}`, `${row.set} rows`));
  Object.keys(model.demo.recipes).forEach((t) => add('thing', t, 'demo', 'recipes'));
  model.examples.forEach((p) => add('screen', p, 'examples', 'examples'));
  add('screen', model.hard_screen, 'hard_screen', 'hard_screen');

  for (const [id, scr] of Object.entries(model.screens)) {
    const put = (kind: RefKind, to: string, from: string, at: string) => add(kind, to, from, at, id);
    put('group', scr.group, id, 'group');
    scr.opened_from.forEach((p) => put('screen', p, id, 'opened_from'));
    scr.rules.forEach((r) => put('rule', r, id, 'rules'));
    put('layout', scr.layout ? `${id}|${scr.layout}` : '', id, 'layout');
    for (const [pid, p] of Object.entries(scr.parts)) {
      put('word', p.word, pid, 'word');
      p.sources.forEach((v) => source(v, pid, 'sources', id));
      p.modes.forEach((m) => put('mode', `${id}|${m}`, pid, 'modes'));
      if (p.in_place_of.startsWith('SCR-')) put('element', p.in_place_of, pid, 'in_place_of');
      p.rules.forEach((r) => put('rule', r, pid, 'rules'));
    }
    for (const [iid, i] of Object.entries(scr.inputs)) {
      put('word', i.word, iid, 'word');
      source(i.writes, iid, 'writes', id);
    }
    for (const [aid, a] of Object.entries(scr.actions)) {
      put('word', a.word, aid, 'word');
      if (a.call) {
        put('call', a.call, aid, 'call');
        Object.keys(a.sends).forEach((k) => put('call_in', `${a.call}.${k}`, aid, 'sends'));
      }
      Object.entries(a.sends).forEach(([k, v]) => source(v, aid, `sends (${k})`, id));
      if (SCREEN_ID.test(a.leads_to)) put('screen', a.leads_to, aid, 'leads_to');
      hands(a.hands_over, aid, 'hands_over', id);
      for (const w of a.other_ways) {
        if (SCREEN_ID.test(w.leads_to)) put('screen', w.leads_to, aid, 'other_ways');
        hands(w.hands_over, aid, 'other_ways', id);
      }
      a.reloads.forEach((c) => put('call', c, aid, 'reloads'));
      a.empties.forEach((v) => {
        put('shared', v.split('.')[0]!, aid, 'empties');
        if (v.includes('.')) put('shared_field', v, aid, 'empties');
      });
      for (const [fid, f] of Object.entries(a.failures)) {
        if (SCREEN_ID.test(f.leads_to)) put('screen', f.leads_to, fid, 'leads_to');
        if (f.mode) put('mode', `${id}|${f.mode}`, fid, 'mode');
      }
    }
    for (const [mid, m] of Object.entries(scr.moments)) if (SCREEN_ID.test(m.leads_to)) put('screen', m.leads_to, mid, 'leads_to');
    scr.reader_order.forEach((e) => { if (/^SCR-[A-Z]?\d+\.\S+$/.test(e)) put('element', e, id, 'reader_order'); });
    for (const [lid, l] of Object.entries(scr.layouts)) {
      for (const z of l.zones) {
        z.parts.forEach((p) => put('element', p, lid, `zone ${z.name}`));
        z.components.forEach((c) => put('component', c, lid, `zone ${z.name}`));
      }
    }
    for (const [tid, t] of Object.entries(scr.tests)) t.rules.forEach((r) => put('rule', r, tid, 'rules'));
  }
  return found;
}

/** Does the thing a reference points to exist? */
export function targetExists(model: AppModel): (ref: Reference) => boolean {
  const elements = new Set(Object.values(model.screens).flatMap((scr) => [...elementsOf(scr)]));
  const words = new Set(Object.values(model.words).flatMap((w) => Object.keys(w)));
  const roles = new Set([...Object.keys(model.roles), ...Object.values(model.roles).map((r) => r.name)]);
  const inside = (to: string): [string, string] => { const i = to.indexOf(to.includes('|') ? '|' : '.'); return [to.slice(0, i), to.slice(i + 1)]; };
  return ({ kind, to }) => {
    const [a, b] = inside(to);
    switch (kind) {
      case 'screen': return to in model.screens;
      case 'group': return to in model.groups;
      case 'thing': return to in model.things;
      case 'field': return !!model.things[a] && b in model.things[a].fields;
      case 'call': return to in model.calls;
      case 'call_in': return !model.calls[a] || nested(model.calls[a].in, b);
      case 'call_out': return !model.calls[a] || nested(model.calls[a].out, b);
      case 'call_error': return !!model.calls[a] && b in model.calls[a].errors;
      case 'shared': return to in model.shared;
      case 'shared_field': return !model.shared[a] || b.split('.')[0]! in model.shared[a].fields;
      case 'rule': return to in model.rules;
      case 'message': return to in model.messages;
      case 'word': return words.has(to);
      case 'component': return to in model.components;
      case 'element': return elements.has(to);
      case 'mode': return !!model.screens[a] && (b in model.screens[a].modes || `${a}.${b}` in model.screens[a].modes);
      case 'layout': return !!model.screens[a] && b in model.screens[a].layouts;
      case 'asset': return to in model.assets;
      case 'role': return roles.has(to);
    }
  };
}

/** "tasks.title" is there when the call has it by that name, or has `tasks` (whose record carries the rest). */
function nested(fields: Record<string, unknown>, path: string): boolean {
  return path in fields || path.split('.')[0]! in fields || Object.keys(fields).some((k) => k.endsWith(`.${path}`));
}
