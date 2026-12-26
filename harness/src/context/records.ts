/** One call, rule, shared value or thing as text. Used by the sheet, the group message and the app text. */
import type { AppModel, CallField } from '../contracts/index.ts';
import { line, oneLine } from './text.ts';

function field(name: string, f: CallField): string {
  const kind = f.choices.length ? f.choices.join('|') : f.ref || f.type;
  return `${name}${f.required ? '' : '?'}: ${kind}${f.many ? '[]' : ''}`;
}

function outputs(model: AppModel, name: string): string {
  const call = model.calls[name]!;
  const show = (parent: string): string => call.out_order
    .filter((n) => call.out[n]?.of === parent)
    .map((n) => { const below = show(n); return field(n, call.out[n]!) + (below ? ` {${below}}` : ''); }).join(', ');
  return show('') || 'nothing';
}

/** `markTaskDone(task_id: Task.id) -> task: Task | signed_out, not_found` */
export function signature(model: AppModel, name: string): string {
  const call = model.calls[name]!;
  const input = call.in_order.map((n) => field(n, call.in[n]!)).join(', ');
  const errors = Object.keys(call.errors).sort().join(', ');
  return `${name}(${input}) -> ${outputs(model, name)}${errors ? ` | ${errors}` : ''}${call.live ? '  live' : ''}${call.writes ? '  writes' : ''}`;
}

export function callText(model: AppModel, name: string): string[] {
  const call = model.calls[name]!;
  return [
    `- ${signature(model, name)}`,
    ...line('does', call.does, '    '),
    ...line('who', [call.sign_in ? 'signed in' : 'anyone', ...call.who, call.whose].filter(Boolean).join('; '), '    '),
    ...call.in_order.flatMap((n) => line(`in ${n}`, call.in[n]!.means, '    ')),
    ...call.out_order.flatMap((n) => line(`out ${n}`, call.out[n]!.means, '    ')),
    ...Object.keys(call.errors).sort().flatMap((c) => line(`error ${c}`, call.errors[c]!.when, '    ')),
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
