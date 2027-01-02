/** The right field for each input of a screen: what it writes and which values it may take decide the kind. */
import type { AppModel, FieldType, InputRecord, ScreenModel } from '../../contracts/index.ts';
import { shortRange } from '../../core/index.ts';
import { emptyOf, ScreenScope, type Words } from './screen-values.ts';
import { dot, key, q, wordsOf } from './text.ts';

export interface InputKind {
  type: string; // its type in the state of the screen
  empty: string; // when nothing is typed and nothing is saved
  start: string | null; // what is saved now, as an expression
  field: FieldType;
  choices: string[];
  options: string | null; // for a reference: the rows one can choose from
}

const BOOK: [RegExp, FieldType][] = [
  [/long|note|several lines/i, 'long_text'], [/whole|integer|count/i, 'whole_number'], [/money|amount|price/i, 'money'], [/number/i, 'number'],
  [/yes.?no|switch|toggle|bool/i, 'yes_no'], [/choice|one of|select/i, 'choice'], [/reference/i, 'reference'], [/^date$|day/i, 'date'], [/^time/i, 'time'],
];

/** The field of a thing or call this input writes: from the call that sends `typed.<name>`, else from its own words. */
export function kindOf(model: AppModel, s: ScreenModel, scope: ScreenScope, name: string, input: InputRecord): InputKind {
  let field: FieldType = BOOK.find(([test]) => test.test(input.type))?.[1] ?? 'text';
  let choices: string[] = [];
  let ref = '';
  for (const action of Object.values(s.actions)) {
    const call = model.calls[action.call];
    const sent = Object.entries(action.sends).find(([, from]) => from === `typed.${name}` || from.endsWith(`.${name}`) && from.startsWith('typed'))?.[0] ?? (call?.in[name] ? name : undefined);
    const f = sent ? call?.in[sent] : undefined;
    if (!f) continue;
    field = f.type; choices = f.choices; ref = f.ref;
    break;
  }
  // what another screen sends on for this one (the size chosen here, ordered there) has its values at that call
  if (field === 'choice' && !choices.length) choices = Object.values(model.calls).map((c) => c.in[name]).find((f) => f?.type === 'choice')?.choices ?? [];
  const [thing = '', own = 'id'] = ref.split('.');
  const record = model.things[thing]?.fields[own];
  if (field === 'text' && record?.type === 'long_text') field = 'long_text';
  if (!choices.length) choices = record?.choices ?? [];
  const target = own === 'id' ? thing : record?.refers_to ?? '';
  const start = startOf(scope, name, input);
  const base = { start, field, choices, options: null };
  if (field === 'yes_no') return { ...base, type: 'boolean', empty: String(/^(on|yes|true)\b/i.test(input.starts_as)) };
  if (field === 'whole_number' || field === 'number' || field === 'money') return { ...base, type: 'number | null', empty: field !== 'money' && /^\d+$/.test(input.starts_as.trim()) ? input.starts_as.trim() : 'null' };
  if (field === 'date' || field === 'time') return { ...base, type: 'string | null', empty: 'null' };
  if (field === 'reference' || (field === 'id' && target)) {
    const list = scope.lists.find((l) => l.thing === target);
    const label = list && labelOf(model, target);
    if (list && label) return { ...base, field: 'reference', type: 'string | null', empty: 'null', options: `(${ScreenScope.readVar(list.call)}.value?.${list.list} ?? []).map((one) => ({ value: String(${dot('one', list.key ?? 'id')}), label: ${labelIn(model, list.call, list.list, label)} }))` };
    return { ...base, field: 'text', type: 'string | null', empty: 'null' };
  }
  // a choice that must be made stands on the value of the book, else on its first one: the next screen refuses an empty one
  const chosen = field === 'choice' ? choices.find((c) => c === input.starts_as.trim()) ?? (input.required ? choices[0] : undefined) : undefined;
  // a choice keeps the values it may have as its type: the next screen and its call take no other text
  if (field === 'choice' && choices.length) return { ...base, type: [...choices, ''].map(q).join(' | '), empty: `(${q(chosen ?? '')} as const)` };
  return { ...base, type: 'string', empty: emptyOf('text') };
}

function labelOf(model: AppModel, thing: string): string | null {
  const record = model.things[thing];
  return record?.field_order.find((f) => /name|title|label/.test(f) && record.fields[f]?.type === 'text') ?? record?.field_order.find((f) => record.fields[f]?.type === 'text') ?? null;
}
function labelIn(model: AppModel, call: string, list: string, label: string): string {
  const fields = Object.entries(model.calls[call]!.out).filter(([k, f]) => f.of === list || k.startsWith(`${list}.`)).map(([k]) => k.slice(k.lastIndexOf('.') + 1));
  const best = fields.includes(label) ? label : fields.find((f) => /name|title|label/.test(f));
  return best ? `String(${dot('one', best)} ?? '')` : "''";
}

/** `Change: getTask.title` names the answer it starts with; else the answer with the same name. */
function startOf(scope: ScreenScope, name: string, input: InputRecord): string | null {
  const named = [...input.starts_as.matchAll(/[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+/g)].map((m) => scope.value(m[0], {})).find((f) => f && !f.many && !f.code.startsWith('form.'));
  if (named) return named.code;
  for (const call of scope.reads) {
    const found = scope.value(`${call}.${name}`, {}) ?? Object.keys(scope.model.calls[call]!.out).map((k) => (k.endsWith(`.${name}`) ? scope.value(`${call}.${k}`, {}) : null)).find(Boolean) ?? null;
    if (found && !found.many) return found.code;
  }
  return null;
}

/** The line of JSX. `label` is already an expression. */
export function fieldOf(id: string, name: string, label: string, kind: InputKind, input: InputRecord, words: Words): string {
  const value = dot('form', name);
  const set = (from: string): string => `(next) => setTyped((old) => ({ ...old, ${key(name)}: ${from} }))`;
  const head = `testID="${id}" label={${label}}`;
  const max = /(\d+)\s*(?:to|-|–)\s*(\d+)\s*(?:letters|characters)/i.exec(input.limits)?.[2] ?? /(?:longest|at most|up to)\s+(\d+)\s*(?:letters|characters)/i.exec(input.limits)?.[1];
  const more = max ? ` max={${max}}` : '';
  switch (kind.field) {
    case 'yes_no': return `<Switch ${head} value={${value}} onChange={${set('next')}} />`;
    case 'whole_number': {
      const range = shortRange(input.type, input.limits);
      if (range) return `<Stepper ${head} min={${range.min}} max={${range.max}} step={${range.step}} value={${value} ?? ${range.min}} onChange={${set('next')}} />`;
      return `<NumberField ${head} value={${value}} onChange={${set('next')}} />`;
    }
    case 'number': return `<NumberField ${head} decimals={2} value={${value}} onChange={${set('next')}} />`;
    case 'money': return `<NumberField ${head} decimals={2} value={${value} === null ? null : ${value} / 100} onChange={${set('next === null ? null : Math.round(next * 100)')}} />`;
    case 'date': return `<DateField ${head} today={today} words={{ previousMonth: '‹', nextMonth: '›' }} value={${value}} onChange={${set('next')}} />`;
    case 'time': return `<TimeField ${head} value={${value}} onChange={${set('next')}} />`;
    case 'choice': if (kind.choices.length) {
      const options = kind.choices.map((c) => {
        const word = words.named(new RegExp(`(^|[._])${wordsOf(c).join('_')}$`));
        return `{ value: ${q(c)}, label: ${word ? `say(${q(word)})` : q(c.replaceAll('_', ' '))} }`;
      });
      return `<Choice ${head} options={[${options.join(', ')}]} value={${value} ? [${value}] : []} onChange={${set(`(next[0] ?? '') as Typed[${q(name)}]`)}} />`;
    } break;
    case 'reference': if (kind.options) return `<Picker ${head} options={${kind.options}} value={${value}} onChange={${set('next')}} />`; break;
    case 'long_text': return `<LongField ${head}${more} value={${value}} onChange={${set('next')}} />`;
    default: break;
  }
  const text = kind.type.includes('null') ? `${value} ?? ''` : value;
  const code = /code|digits/.test(name) ? ' keyboard="number-pad"' : /e_?mail/.test(name) ? ' keyboard="email-address" capitals="none"' : /password/.test(name) ? ' secret' : '';
  return `<Field ${head}${more}${code} value={${text}} onChange={${set('next')}} />`;
}
