/** screen.add, screen.change, screen.remove. Removing takes the screen's own tests, words, messages and bar entry with it. */
import type { ScreenModel } from '../../contracts/index.ts';
import { samePath } from '../check.ts';
import { groupForNew, jumpsOf } from '../groups.ts';
import { screenModel } from '../schema.ts';
import { EDITORS, find, operation, refuse, text, type Draft, type Operation } from './draft.ts';

const values = screenModel.omit({
  id: true, name: true, modes: true, parts: true, inputs: true, actions: true, moments: true, order: true, layouts: true, layout: true, layout_why: true, tests: true, by: true,
}).partial().strict();

function pathFree(d: Draft, id: string, path: string): void {
  const other = Object.values(d.model.screens).find((x) => x.id !== id && samePath(x.path) === samePath(path));
  if (other) refuse('clash', `The path ${path} belongs to ${other.id} (${other.title}). Take another path.`);
}
function joinGroup(d: Draft, scr: ScreenModel, group: string): void {
  for (const g of Object.values(d.model.groups)) g.screens = g.screens.filter((x) => x !== scr.id);
  const target = d.model.groups[group];
  if (target) target.screens.push(scr.id);
  else d.model.groups[group] = { root: scr.id, name: scr.title, screens: [scr.id] };
  scr.group = group;
}
function tidyGroups(d: Draft): void {
  for (const [id, g] of Object.entries(d.model.groups)) {
    if (!g.screens.length) delete d.model.groups[id];
    else if (!g.screens.includes(g.root)) g.root = g.screens[0]!;
  }
}
const wordsOf = (scr: ScreenModel): string[] => [...Object.values(scr.parts), ...Object.values(scr.inputs), ...Object.values(scr.actions)].map((e) => e.word).filter(Boolean);

export const screenOps: Operation[] = [
  operation({
    op: 'screen.add', about: 'Adds a screen with its route. Add its parts, buttons, layout and a button that opens it in the same call.', who: EDITORS,
    args: { screen: values.extend({ id: text.optional(), name: text.min(1), title: text.min(1), path: screenModel.shape.path, job: text.min(1) }).strict() },
    example: { screen: { name: 'note_list', title: 'Notes', path: '/notes', job: 'One reads the notes.', sign_in: 'needed' } },
    run(d, { screen: { id, group, ...s } }) {
      const now = Object.values(d.model.screens).find((x) => x.name === s.name);
      if (now) {
        if (samePath(now.path) === samePath(s.path) && now.title === s.title && (!id || id === now.id)) return d.already(`the screen ${now.id} is ${s.name}`);
        d.clash(`The route ${s.name}`, { id: now.id, title: now.title, path: now.path });
      }
      const given = d.givenId(id, 'SCR-H');
      if (d.model.screens[given]) d.clash(`The screen ${given}`, d.model.screens[given].title);
      if (group && !d.model.groups[group]) refuse('not_found', `There is no group ${group}. Leave \`group\` out and code picks one.`);
      pathFree(d, given, s.path);
      const scr: ScreenModel = {
        group: '', family: '', kind: '', main: false, first_question: '', needs: [], who: [], sign_in: 'needed', not_allowed: '', when_missing: '', back: '', after_leaving: '',
        opened_from: [], from_outside: [], works_on: [], handover: [], reader_order: [], for_everybody: [], rules: [], still_open: [], ...s,
        id: given, modes: {}, parts: {}, inputs: {}, actions: {}, moments: {}, order: { parts: [], inputs: [], actions: [] },
        layouts: { [`${given}.layout.A`]: {
          name: 'A', idea: '', recommended: true, leads: '', grouping: '', action_place: '', zones: [], bar: '', thumb: '', moves: [], moments: [],
          small_phone: '', large_text: '', same_in_all: [], remembered_for: '',
        } },
        layout: `${given}.layout.A`, tests: {}, by: d.ctx.by,
      };
      d.model.screens[given] = scr;
      let free = 1;
      while (d.model.groups[`G${free}`]) free += 1;
      joinGroup(d, scr, group ?? groupForNew(d.model, given) ?? `G${free}`);
      d.assigned = { screen: { ...s, id: given, ...(group ? { group } : {}) } };
      d.touch(given);
    },
  }),
  operation({
    op: 'screen.change', about: 'Changes route or behaviour of a screen, not its name. For parts and buttons use element.change.', who: EDITORS,
    args: { screen: text, set: values }, example: { screen: 'SCR-006', set: { back: 'goes to the list' } },
    run(d, { screen, set: { group, ...set } }) {
      const scr = find(d.model.screens, screen, 'screen');
      if (set.path) pathFree(d, screen, set.path);
      if (group && group !== scr.group) { find(d.model.groups, group, 'group'); joinGroup(d, scr, group); tidyGroups(d); d.touch(screen); }
      if (Object.keys(set).length || !group) d.change<ScreenModel>(screen, scr, set, { fixed: ['path', 'needs', 'sign_in'] });
    },
  }),
  operation({
    op: 'screen.remove', about: 'Removes a screen. Refused while a button, a journey or a role still leads to it, unless the same call changes those.', who: EDITORS, removes: true,
    args: { screen: text }, example: { screen: 'SCR-H01' },
    run(d, { screen }) {
      const m = d.model;
      const scr = m.screens[screen];
      if (!scr) return d.already(`there is no screen ${screen}`);
      d.bookFact(scr.by, `The screen ${screen}`);
      delete m.screens[screen];
      const drop = (ids: string[]) => ids.filter((x) => x !== screen);
      for (const x of Object.values(m.screens)) x.opened_from = drop(x.opened_from);
      for (const r of [...Object.values(m.calls), ...Object.values(m.rules), ...Object.values(m.things), ...Object.values(m.phone), ...Object.values(m.groups)]) r.screens = drop(r.screens);
      for (const c of Object.values(m.components)) c.used_on = drop(c.used_on);
      for (const r of Object.values(m.roles)) r.main_places = drop(r.main_places);
      const bar = m.look.navigation;
      for (const role of Object.keys(bar.places)) bar.places[role] = drop(bar.places[role]!);
      bar.bar_on = drop(bar.bar_on);
      for (const v of Object.values(m.shared)) for (const key of ['written_by', 'read_by', 'reload_after', 'emptied_when'] as const) {
        v[key] = v[key].filter((x) => x !== screen && !x.startsWith(`${screen}.`));
      }
      m.examples = drop(m.examples);
      if (m.hard_screen === screen) m.hard_screen = null;
      tidyGroups(d);
      const orphans = new Set(wordsOf(scr));
      for (const [id, message] of Object.entries(m.messages)) if (message.opens === screen) { orphans.add(message.text_key); delete m.messages[id]; d.retire(id); }
      for (const [key, w] of Object.entries(m.words[m.app.languages[0]!] ?? {})) if (w.at === screen || w.at.startsWith(`${screen}.`)) orphans.add(key);
      const used = new Set([...Object.values(m.screens).flatMap(wordsOf), ...Object.values(m.messages).map((x) => x.text_key)]);
      orphans.forEach((key) => {
        if (!used.has(key)) d.dropWord(key);
        else for (const words of Object.values(m.words)) if (words[key]?.at.startsWith(screen)) words[key].at = '';
      });
      for (const id of [...Object.keys(scr.parts), ...Object.keys(scr.inputs), ...Object.keys(scr.actions), ...Object.keys(scr.moments), ...Object.keys(scr.tests),
        ...Object.values(scr.actions).flatMap((a) => Object.keys(a.failures))]) d.retire(id);
      d.retire(screen);
      if (jumpsOf(scr).length) d.warn(`${screen} opened ${jumpsOf(scr).join(', ')}. Check that each can still be reached.`);
    },
  }),
];
