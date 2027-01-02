/** element.add, element.change, element.remove: part, input, button, failure, moment or mode of a screen. */
import { z } from 'zod';
import type { ActionRecord, ScreenModel } from '../../contracts/index.ts';
import { isSafeName } from '../check.ts';
import { actionRecord, failureRecord, inputRecord, modeRecord, momentRecord, partRecord } from '../schema.ts';
import { find, FIXERS, operation, refuse, same, text, words, type Draft, type Operation } from './draft.ts';

type Row = Record<string, unknown>;
const KINDS = {
  part: { home: 'parts', shape: partRecord.omit({ by: true }).partial().strict(), blank: { what: '', says: '', word: '', sources: [], format: '', missing: '', longest: '', modes: [], in_place_of: '', rules: [] } },
  input: { home: 'inputs', shape: inputRecord.omit({ by: true }).partial().strict(), blank: { label: '', word: '', what: '', type: 'text', required: false, limits: '', starts_as: '', when_wrong: '', kept: '', writes: '' } },
  button: {
    home: 'actions', shape: actionRecord.omit({ by: true, failures: true }).partial().strict(),
    blank: { label: '', word: '', does: '', stands: '', works_when: [], call: '', sends: {}, never: [], second_press: '', locked: '', danger: '', changes: '', says: '', leads_to: '', other_ways: [], hands_over: {}, back_from_there: '', reloads: [], empties: [], failures: {}, no_internet: '', answer_lost: '', others_see: '' },
  },
  failure: { home: 'failures', shape: failureRecord.partial().strict(), blank: { code: '', mode: '', kept: '', says: '', next: '', leads_to: '' } },
  moment: { home: 'moments', shape: momentRecord.partial().strict(), blank: { moment: '', happens: '', says: '', can_do: '', question: '', leads_to: '' } },
  mode: { home: 'modes', shape: modeRecord, blank: { when: '' } },
} as const;
type Kind = keyof typeof KINDS;
/** one small `set` for each kind, shown when `set` was not understood */
const EXAMPLE: Record<Kind, Row> = {
  part: { what: 'How many cups were ordered', sources: ['getOrder.cups'] },
  input: { what: 'How many cups', type: 'number', required: true, limits: '1 to 9' },
  button: { does: 'Opens the tip page.', leads_to: 'SCR-007' },
  failure: { code: 'not_found', says: 'This order is gone.', next: 'Go back to the list.' },
  moment: { moment: 'The order is ready', happens: 'The line turns green.', says: 'Ready' },
  mode: { when: 'No order yet' },
};
const kind = z.enum(['part', 'input', 'button', 'failure', 'moment', 'mode']);
const set = z.record(z.string(), z.unknown());
const hasWord = (k: Kind): k is 'part' | 'input' | 'button' => k === 'part' || k === 'input' || k === 'button';

function checked(k: Kind, values: Row): Row {
  const parsed = KINDS[k].shape.safeParse(values);
  if (parsed.success) return parsed.data as Row;
  // every mistake at once: a small model that hears one at a time pays a turn for each
  const problems = parsed.error.issues.slice(0, 4).map((i) => `${i.path.join('.') || 'top'}: ${i.message}`);
  return refuse('bad_args', `\`set\` of a ${k}, ${problems.join('; ')}. Allowed: ${Object.keys(KINDS[k].shape.shape).join(', ')}. Example: ${JSON.stringify(EXAMPLE[k])}`);
}
const full = (scr: string, name: string): string => (name.startsWith(`${scr}.`) ? name : `${scr}.${name}`);
/** the records of this kind and the full ID of a name; a failure lives in its button */
function place(scr: ScreenModel, k: Kind, name: string, button?: string): { records: Row; id: string } {
  if (k === 'mode') return { records: scr.modes, id: name };
  if (k !== 'failure') return { records: scr[KINDS[k].home] as Row, id: full(scr.id, name) };
  const owner = button ? full(scr.id, button) : name.startsWith(`${scr.id}.`) ? name.split('.').slice(0, -1).join('.') : '';
  if (!owner) refuse('bad_args', 'A failure needs `button`: the button it belongs to.');
  return { records: find(scr.actions, owner, 'button').failures as Row, id: name.startsWith(`${owner}.`) ? name : `${owner}.${name}` };
}
/** a new jump is a new way in; call errors without a failure are named */
function afterButton(d: Draft, screen: string, id: string, a: ActionRecord): void {
  const target = d.model.screens[a.leads_to];
  if (target && target.id !== screen && !target.opened_from.includes(screen)) target.opened_from.push(screen);
  const known = new Set(Object.values(a.failures).map((f) => f.code));
  const missing = Object.keys(d.model.calls[a.call]?.errors ?? {}).filter((e) => !known.has(e));
  if (missing.length) d.warn(`${id} calls ${a.call}, but has no failure for: ${missing.join(', ')}. The general sentence is shown for them.`);
}

/** A wish that adds a field and its input: the button that saves the form sends it, whether or not the list of operations says so. */
export function sendTyped(d: Draft, screens: ScreenModel[], name: string): void {
  if (!d.ctx.user_change) return;
  for (const scr of screens) {
    if (!scr.inputs[`${scr.id}.${name}`]) continue;
    for (const [id, a] of Object.entries(scr.actions)) {
      if (!d.model.calls[a.call]?.in[name] || name in a.sends) continue;
      a.sends[name] = `typed.${name}`;
      d.touch(scr.id, id);
    }
  }
}

export const elementOps: Operation[] = [
  operation({
    op: 'element.add', about: 'Adds a part, input, button, failure, moment or mode to a screen. `text` makes its word.', who: FIXERS,
    args: { screen: text, kind, name: text.min(1), button: text.optional(), text: words.optional(), set: set.optional(), after: text.optional() },
    example: { screen: 'SCR-006', kind: 'button', name: 'add_tip', text: 'Add a tip', set: { does: 'Opens the tip page.' } },
    run(d, { screen, kind: k, name, button, text: label, set: given = {}, after }) {
      const scr = find(d.model.screens, screen, 'screen');
      const { records, id } = place(scr, k, name, button);
      const values = checked(k, given);
      const short = id.split('.').at(-1)!;
      if (!isSafeName(short)) refuse('unsafe_name', `The name "${short}" cannot be used in code. Use small letters, digits and _.`);
      const now = records[id] as Row | undefined;
      if (now) {
        if (Object.entries(values).every(([key, v]) => same(now[key], v))) return d.already(`${id} exists`);
        d.clash(id, Object.fromEntries(Object.keys(values).map((key) => [key, now[key]])));
      }
      if (k !== 'mode') d.fresh(id);
      if (k !== 'mode' && [scr.parts, scr.inputs, scr.actions, scr.moments].some((r) => id in r)) refuse('clash', `${id} is already another element of ${screen}. Take another name.`);
      const record: Row = { ...structuredClone(KINDS[k].blank), ...values, ...(hasWord(k) ? { by: d.ctx.by } : {}) };
      if (k === 'failure' && !record.code) record.code = short;
      if (label !== undefined) {
        if (!hasWord(k)) refuse('bad_args', `A ${k} has no word of its own. Put the sentence in \`set.says\`.`);
        const key = String(record.word || `${scr.name}.${short}`);
        d.putWord(key, label, id);
        record.word = key;
        record[k === 'part' ? 'says' : 'label'] ||= typeof label === 'string' ? label : label[d.model.app.languages[0]!];
      }
      records[id] = record;
      if (hasWord(k)) {
        const order = scr.order[KINDS[k].home];
        const at = after ? order.indexOf(full(screen, after)) : -1;
        order.splice(at < 0 ? order.length : at + 1, 0, id);
      }
      if (k === 'button') afterButton(d, screen, id, record as unknown as ActionRecord);
      if (k === 'input') sendTyped(d, [scr], short);
      d.touch(screen, id);
    },
  }),
  operation({
    op: 'element.change', about: 'Changes values of a part, input, button, failure, moment or mode.', who: FIXERS,
    args: { screen: text, kind, name: text.min(1), button: text.optional(), set }, example: { screen: 'SCR-006', kind: 'button', name: 'done', set: { does: 'Crosses the task off.' } },
    run(d, { screen, kind: k, name, button, set: given }) {
      const scr = find(d.model.screens, screen, 'screen');
      const { records, id } = place(scr, k, name, button);
      const record = find(records, id, k) as Row;
      const values = checked(k, given);
      const differs = Object.entries(values).some(([key, v]) => !same(record[key], v));
      if (differs && !hasWord(k)) d.bookFact(k === 'failure' ? scr.actions[id.split('.').slice(0, -1).join('.')]!.by : scr.by, id);
      if (!d.change(id, record, values, { fixed: ['call', 'type'] })) return;
      if (k === 'button') afterButton(d, screen, id, record as unknown as ActionRecord);
      d.touch(screen);
    },
  }),
  operation({
    op: 'element.remove', about: 'Removes a part, input, button, failure, moment or mode, and its word when nothing else shows it.', who: FIXERS, removes: true,
    args: { screen: text, kind, name: text.min(1), button: text.optional() }, example: { screen: 'SCR-006', kind: 'button', name: 'add_tip' },
    run(d, { screen, kind: k, name, button }) {
      const scr = d.model.screens[screen];
      if (!scr) return d.already(`there is no screen ${screen}`);
      if (k === 'failure' && button && !scr.actions[full(screen, button)]) return d.already(`${screen} has no button ${button}`);
      const { records, id } = place(scr, k, name, button);
      const record = records[id] as Row | undefined;
      if (!record) return d.already(`there is no ${k} ${id}`);
      d.bookFact(String(record.by ?? scr.by), id);
      delete records[id];
      if (k === 'button') Object.keys(record.failures as object).forEach((f) => d.retire(f));
      if (hasWord(k)) scr.order[KINDS[k].home] = scr.order[KINDS[k].home].filter((x) => x !== id);
      scr.reader_order = scr.reader_order.filter((x) => x !== id);
      for (const l of Object.values(scr.layouts)) for (const zone of l.zones) zone.parts = zone.parts.filter((x) => x !== id);
      const key = String(record.word ?? '');
      const shown = Object.values(d.model.screens).flatMap((x) => [...Object.values(x.parts), ...Object.values(x.inputs), ...Object.values(x.actions)]).some((e) => e.word === key);
      if (key && !shown && !Object.values(d.model.messages).some((m) => m.text_key === key)) d.dropWord(key);
      if (k === 'mode') d.dropped.set(`${screen}|${id}`, d.index); else d.retire(id);
      d.touch(screen);
    },
  }),
];
