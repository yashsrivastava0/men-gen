/** Parts, inputs, buttons, moments and words of a sheet. The ID of each is its testID. */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { line, oneLine, pairs } from '../text.ts';

const main = (model: AppModel) => model.words[model.app.languages[0] ?? ''] ?? {};

/** `say('task_list.done') "Done"` */
function word(model: AppModel, key: string, fallback: string): string {
  if (!key) return oneLine(fallback) ? `"${oneLine(fallback)}"` : '';
  const w = main(model)[key];
  const values = w?.placeholders.length ? `, { ${[...w.placeholders].sort().join(', ')} }` : '';
  return `say('${key}'${values}) "${oneLine(w?.text ?? fallback)}"`;
}

/** Why a button is grey, as code: the book gives the sentence here and its key in the list of words. */
function reason(model: AppModel, s: ScreenModel, id: string, text: string): string {
  const all = Object.entries(main(model));
  const same = all.filter(([, w]) => w.text.trim() === text.trim());
  const key = (all.find(([, w]) => w.at === id) ?? same.find(([, w]) => w.at.startsWith(s.id)) ?? same[0])?.[0] ?? '';
  return word(model, key, text);
}

/** The book's order first, then whatever it forgot. */
function ordered(order: string[], records: Record<string, unknown>): string[] {
  return [...order.filter((id) => records[id]), ...Object.keys(records).filter((id) => !order.includes(id)).sort()];
}

export function parts(model: AppModel, s: ScreenModel): string[] {
  return ordered(s.order.parts, s.parts).flatMap((id) => {
    const p = s.parts[id]!;
    return [
      `- ${id}  ${oneLine(p.what)}`, ...line('says', word(model, p.word, p.says), '    '),
      ...line('from', p.sources.join(', '), '    '), ...line('format', p.format, '    '), ...line('missing', p.missing, '    '),
      ...line('longest', p.longest, '    '), ...line('only in', p.modes.join(', '), '    '),
      ...line('in place of', p.in_place_of, '    '), ...line('rules', p.rules.join(', '), '    '),
    ];
  });
}

export function inputs(model: AppModel, s: ScreenModel): string[] {
  return ordered(s.order.inputs, s.inputs).flatMap((id) => {
    const i = s.inputs[id]!;
    return [
      `- ${id}  ${word(model, i.word, i.label)}  ${i.type}${i.required ? ', required' : ', optional'}`,
      ...line('what', i.what, '    '), ...line('limits', i.limits, '    '), ...line('starts as', i.starts_as, '    '),
      ...line('when wrong', i.when_wrong, '    '), ...line('kept', i.kept, '    '), ...line('writes', i.writes, '    '),
    ];
  });
}

export function actions(model: AppModel, s: ScreenModel): string[] {
  const place = (id: string) => (id ? `${id}${model.screens[id] ? ` ${model.screens[id]!.name}` : ''}` : '');
  return ordered(s.order.actions, s.actions).flatMap((id) => {
    const a = s.actions[id]!;
    return [
      `- ${id}  ${word(model, a.word, a.label)}`, ...line('does', a.does, '    '), ...line('stands', a.stands, '    '),
      ...a.works_when.map((w, n) => `    works only when: ${oneLine(w.condition)}${w.says_otherwise ? `; else ${reason(model, s, `${id}.not_${n + 1}`, w.says_otherwise)}, given as blocked (the button draws it as ${id}.not_${n + 1})` : ''}`),
      a.call ? `    call: ${a.call}(${pairs(a.sends)})` : '    call: none',
      ...line('second press', a.second_press, '    '), ...line('while busy', a.locked, '    '), ...line('danger', a.danger, '    '),
      ...line('changes', a.changes, '    '), ...line(`afterwards says (${id}.done)`, a.says, '    '),
      ...line('goes to', [place(a.leads_to), pairs(a.hands_over)].filter(Boolean).join(' with '), '    '),
      ...a.other_ways.flatMap((w) => line('or goes to', `${place(w.leads_to)} when ${w.when} ${pairs(w.hands_over)}`, '    ')),
      ...line('back from there', a.back_from_there, '    '), ...line('loads again', a.reloads.join(', '), '    '), ...line('empties', a.empties.join(', '), '    '),
      ...Object.keys(a.failures).sort().flatMap((f) => {
        const x = a.failures[f]!;
        return line(`fails ${x.code || x.mode} (${f})`, [x.says && `"${x.says}"`, x.kept && `keeps ${x.kept}`, x.next, x.leads_to && `go ${place(x.leads_to)}`].filter(Boolean).join('; ') || 'the book says no words', '    ');
      }),
      ...line(`no internet (${id}.no_internet)`, a.no_internet, '    '), ...line(`answer lost (${id}.answer_lost)`, a.answer_lost, '    '),
      ...line('others see', a.others_see, '    '),
    ];
  });
}

export function moments(s: ScreenModel): string[] {
  return Object.keys(s.moments).sort().flatMap((id) => {
    const m = s.moments[id]!;
    return [`- ${id}  ${oneLine(m.moment)}`, ...line('happens', m.happens, '    '), ...line('says', m.says, '    '),
      ...line('can do', m.can_do, '    '), ...line('leads to', m.leads_to, '    ')];
  });
}

/** Keys of this screen that no part, input or button above already shows. */
export function words(model: AppModel, s: ScreenModel): string[] {
  const shown = new Set([...Object.values(s.parts), ...Object.values(s.inputs), ...Object.values(s.actions)].map((r) => r.word));
  const table = main(model);
  return Object.keys(table).sort()
    .filter((k) => !shown.has(k) && (k.startsWith(`${s.name}.`) || table[k]!.at === s.id || table[k]!.at.startsWith(`${s.id}.`)))
    .map((k) => `- ${word(model, k, '')}${table[k]!.at ? `  at ${table[k]!.at}` : ''}`);
}
