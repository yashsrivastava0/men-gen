/** One call, rule, shared value or thing as text. Used by the sheet, the group message and the app text. */
import type { AppModel, CallField } from '../contracts/index.ts';
import { wholeRow } from '../core/index.ts';
import { line, oneLine } from './text.ts';

function field(name: string, f: CallField, answers = false): string {
  // the handler's type says the whole row here; a test that was told `Flat.id` compared it with the ID
  const row = answers ? wholeRow(f, name) : '';
  const kind = f.choices.length ? f.choices.join('|') : row ? `${row} row` : f.ref || f.type;
  return `${name}${f.required ? '' : '?'}: ${kind}${f.many ? '[]' : ''}`;
}

/** Nested fields stand in braces behind their parent, without its name in front. */
function fields(order: string[], records: Record<string, CallField>, answers = false, parent = ''): string {
  return order.filter((n) => (records[n]?.of ?? null) === parent).map((n) => {
    const own = parent && n.startsWith(`${parent}.`) ? n.slice(parent.length + 1) : n;
    const below = fields(order, records, answers, n);
    return field(own, records[n]!, answers && !parent) + (below ? ` {${below}}` : '');
  }).join(', ');
}

/** An answer is an object, also with one name in it: without the braces a writer of tests took the one value for the answer. */
const answer = (names: string): string => (names ? `{ ${names} }` : 'nothing');

/** For the overview: names only, so that every call of the app fits. Types stand in the sheets and in shared/generated. */
export function shortSignature(model: AppModel, name: string): string {
  const call = model.calls[name]!;
  const top = (order: string[], records: Record<string, CallField>) => order.filter((n) => records[n]?.of === '')
    .map((n) => n + (records[n]!.required ? '' : '?') + (records[n]!.many ? '[]' : '')).join(', ');
  const errors = Object.keys(call.errors).sort().join(', ');
  return `${name}(${top(call.in_order, call.in)}) -> ${answer(top(call.out_order, call.out))}${errors ? ` | ${errors}` : ''}${call.live ? '  live' : ''}${call.writes ? '  writes' : ''}`;
}

/** Failure codes that mean the same in three or more calls: said once in the app text, not at every call. */
export function commonErrors(model: AppModel): Record<string, string> {
  const count = new Map<string, number>();
  for (const call of Object.values(model.calls)) {
    for (const [code, e] of Object.entries(call.errors)) count.set(`${code}\n${e.when}`, (count.get(`${code}\n${e.when}`) ?? 0) + 1);
  }
  const out: Record<string, string> = {};
  for (const key of [...count.keys()].sort()) {
    const [code, when] = key.split('\n') as [string, string];
    if (count.get(key)! >= 3 && !(code in out)) out[code] = when;
  }
  return out;
}

/** `markTaskDone(task_id: Task.id) -> { task: Task } | signed_out, not_found` */
export function signature(model: AppModel, name: string): string {
  const call = model.calls[name]!;
  const input = fields(call.in_order, call.in);
  const errors = Object.keys(call.errors).sort().join(', ');
  return `${name}(${input}) -> ${answer(fields(call.out_order, call.out, true))}${errors ? ` | ${errors}` : ''}${call.live ? '  live' : ''}${call.writes ? '  writes' : ''}`;
}

/** Names instead of ROL-… */
export const people = (model: AppModel, ids: string[]) => ids.map((id) => model.roles[id]?.name ?? id);

export function callText(model: AppModel, name: string): string[] {
  const call = model.calls[name]!;
  const known = commonErrors(model);
  return [
    `- ${signature(model, name)}`,
    ...line('does', call.does, '    '),
    ...line('who', [call.sign_in ? 'signed in' : 'anyone', ...people(model, call.who), call.whose].filter(Boolean).join('; '), '    '),
    ...call.in_order.flatMap((n) => line(`in ${n}`, call.in[n]!.means, '    ')),
    ...call.out_order.flatMap((n) => line(`out ${n}`, call.out[n]!.means, '    ')),
    ...Object.keys(call.errors).sort().filter((c) => known[c] !== call.errors[c]!.when).flatMap((c) => line(`error ${c}`, call.errors[c]!.when, '    ')),
    ...line('sent twice', call.second_call, '    '), ...line('all or nothing', call.all_or_nothing, '    '),
    ...line('pages', call.paging, '    '), ...line('live', call.live_text, '    '),
    ...line('loads again', [...call.reloads].sort().join(', '), '    '),
  ];
}

export function ruleText(model: AppModel, id: string): string[] {
  const rule = model.rules[id]!;
  const inputs = Object.keys(rule.inputs).sort().map((k) => `${k} = ${rule.inputs[k]}`).join(', ');
  return [
    `- ${id}: ${oneLine(rule.text)}`,
    ...line('except', rule.exceptions, '    '), ...line('figures', rule.figures.join('; '), '    '),
    ...line('formula', rule.formula, '    '),
    ...line('example', [rule.example_text, inputs && `${inputs} gives ${rule.expected}`].filter(Boolean).join(' '), '    '),
  ];
}

export function sharedText(model: AppModel, name: string): string[] {
  const s = model.shared[name]!;
  return [
    `- ${name} { ${s.field_order.map((f) => `${f}: ${s.fields[f]?.type ?? 'other'}${s.fields[f]?.many ? '[]' : ''}`).join(', ')} }: ${oneLine(s.means)}`,
    ...line('kept', `${s.kept_in}, ${s.kept}`, '    '), ...line('emptied', s.emptied_when.join('; '), '    '),
    ...line('loaded again', s.reload_after.join('; '), '    '),
  ];
}

export function thingLine(model: AppModel, name: string): string {
  const thing = model.things[name]!;
  const fields = thing.field_order.map((n) => {
    const f = thing.fields[n]!;
    const kind = f.choices.length ? f.choices.join('|') : f.refers_to || f.type;
    return `${n}${f.required ? '' : '?'}: ${kind}${f.many ? '[]' : ''}`;
  });
  const states = thing.states.map((s) => s.name + (s.start ? ' (start)' : '')).join(', ');
  return `- ${name} { ${fields.join(', ')} }${states ? `  states: ${states}` : ''}`;
}

/** The ways out of a journey that start or end on one of these screens. */
export function branchLines(model: AppModel, journey: string, screens: string[], mark = ''): string[] {
  const j = model.journeys[journey]!;
  return j.branches.filter((b) => screens.includes(j.steps[b.at - 1]?.screen ?? '') || screens.includes(b.leads_to))
    .flatMap((b) => line(`${mark}or at ${b.at}`, `${b.case}: ${b.way_out}`, '    '));
}
