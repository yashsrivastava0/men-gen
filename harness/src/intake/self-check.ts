/** Every name the model uses must exist in it. Our own small check: the app-model part has the full one. */
import type { AppModel } from '../contracts/index.ts';

export interface Unresolved { at: string; names: string }

/** Does a value's source ("listTasks.tasks.title", "me.name", "typed.x") exist? */
export function sourceExists(model: AppModel, source: string, screen: string): boolean {
  const [head = '', ...rest] = source.split('.');
  const path = rest.join('.');
  if (head === 'fixed' || head === 'phone') return true;
  const page = model.screens[screen];
  if (head === 'typed') return !path || !!page?.inputs[`${screen}.${rest[0]}`];
  if (head === 'route') return !path || !!page?.needs.some((n) => n.name === rest[0]);
  const shared = model.shared[head];
  if (shared) return !path || !!shared.fields[rest[0]!];
  const call = model.calls[head];
  return !!call && (!path || path in call.out || rest[0]! in call.out);
}

export function selfCheck(model: AppModel): Unresolved[] {
  const found: Unresolved[] = [];
  const need = (ok: unknown, at: string, names: string) => { if (!ok) found.push({ at, names }); };
  const screen = (id: string | null, at: string) => need(!id || model.screens[id], at, id ?? '');
  const each = <T>(all: Record<string, T>, run: (row: T, id: string) => void) => Object.entries(all).forEach(([id, row]) => run(row, id));
  const words = model.words[model.app.languages[0]!] ?? {};

  each(model.roles, (r, id) => { screen(r.first_screen, id); r.main_places.forEach((s) => screen(s, id)); });
  each(model.groups, (g, id) => [g.root, ...g.screens].forEach((s) => screen(s, id)));
  each(model.messages, (m, id) => { screen(m.opens, id); need(words[m.text_key], id, m.text_key); });
  Object.keys(model.look.parts).forEach((c) => need(model.components[c], 'look', c));
  each(model.things, (t, id) => each(t.fields, (f) => need(!f.refers_to || model.things[f.refers_to], `${id}.${f.name}`, f.refers_to)));
  each(model.shared, (x, id) => each(x.fields, (f, n) => need(!f.refers_to || model.things[f.refers_to], `${id}.${n}`, f.refers_to)));
  each(model.calls, (c, id) => {
    c.reloads.forEach((r) => need(model.calls[r], id, r));
    c.screens.forEach((s) => screen(s, id));
    for (const side of [c.in, c.out]) each(side, (f, n) => {
      const [thing = '', field = ''] = f.ref.split('.');
      need(!f.ref || model.things[thing]?.fields[field], `${id}.${n}`, f.ref);
      need(!f.of || side[f.of], `${id}.${n}`, f.of);
    });
  });
  each(model.rules, (r, id) => { r.screens.forEach((s) => screen(s, id)); r.calls.forEach((c) => need(model.calls[c], id, c)); });
  each(model.journeys, (j, id) => {
    j.steps.forEach((s) => { screen(s.screen, id); need(!s.action || model.screens[s.screen]?.actions[s.action], id, s.action); });
    j.branches.forEach((b) => screen(b.leads_to, b.id));
  });
  each(model.screens, (s, id) => {
    need(model.groups[s.group], id, `group ${s.group}`);
    need(s.layouts[s.layout], id, `layout ${s.layout}`);
    s.opened_from.forEach((x) => screen(x, id));
    s.rules.forEach((r) => need(model.rules[r], id, r));
    const places = { ...s.parts, ...s.inputs, ...s.actions } as Record<string, { word: string }>;
    each(places, (p, at) => need(!p.word || words[p.word], at, p.word));
    each(s.parts, (p, at) => { p.sources.forEach((x) => need(sourceExists(model, x, id), at, x)); p.rules.forEach((r) => need(model.rules[r], at, r)); });
    each(s.moments, (m, at) => screen(m.leads_to, at));
    each(s.tests, (t, at) => t.rules.forEach((r) => need(model.rules[r], at, r)));
    each(s.actions, (a, at) => {
      need(!a.call || model.calls[a.call], at, a.call);
      a.reloads.forEach((c) => need(model.calls[c], at, c));
      a.empties.forEach((x) => need(model.shared[x.split('.')[0]!], at, x));
      Object.values(a.sends).forEach((x) => need(sourceExists(model, x, id), at, x));
      [a.leads_to, ...a.other_ways.map((o) => o.leads_to)].forEach((x) => screen(x, at));
      each(a.failures, (f, fid) => screen(f.leads_to, fid));
    });
    each(s.layouts, (l, at) => l.zones.forEach((z) => {
      z.parts.forEach((p) => need(places[p], at, p));
      z.components.forEach((c) => need(model.components[c], at, c));
    }));
  });
  return found;
}
