/** The fixed part of a screen file, worked out from the sheet: imports, loads, buttons with what they send and where they lead. */
import type { ActionRecord, AppModel, CallField, ScreenModel } from '../contracts/index.ts';
import { mainJourneys, momentScreen, screensNamed, shortRange, specialStyle } from '../core/index.ts';
import { oneLine } from './text.ts';
import { callsOf } from './used.ts';

const pascal = (name: string) => name.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join('');
const camel = (name: string) => { const p = pascal(name); return p ? p[0]!.toLowerCase() + p.slice(1) : ''; };
const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : `'${name}'`);
const top = (order: string[], fields: Record<string, CallField>) => order.filter((n) => fields[n]?.of === '');
/** What cannot be read from the sheet by code stands as an open name with the book's words beside it: the worker fills it in. */
const open = (name: string, source: string) => `${key(name)}: TODO /* the book: ${oneLine(source).replaceAll('*/', '')} */`;

interface Scope { model: AppModel; s: ScreenModel; shared: Set<string>; used: Set<string>; reads: string[]; /** where what was typed stands: `typed`, or `form` when a saved value shows first */ typed: string }

/** A source of the sheet as code: `route.task_id`, `typed.title`, `getTask.title`, `listTasks.tasks.id`, `me.id`, `phone.new_mark`. */
function code(at: Scope, name: string, source: string, answers = ''): string | null {
  const { model, s } = at;
  const [head = '', ...rest] = source.trim().split('.');
  const need = (x: string) => s.needs.some((n) => n.name === x);
  if (/[^\w.]/.test(source.trim()) || head === 'fixed' || !head) return null;
  if (head === 'route') return rest[0] && need(rest[0]) ? rest[0] : null;
  if (head === 'typed') return rest[0] && Object.keys(s.inputs).some((k) => k.split('.').at(-1) === rest[0]) ? `${at.typed}.${rest[0]}` : null;
  if (head === 'phone' && /mark/.test(rest[0] ?? '')) { at.used.add('newMark'); return 'newMark()'; }
  if (!rest.length) {
    if (need(head)) return head;
    if (answers && model.calls[answers]?.out[head]?.of === '') return `answer.${head}`;
    // a bare name that is neither: the field of the row that was touched
    const rows = at.reads.flatMap((c) => top(model.calls[c]!.out_order, model.calls[c]!.out).filter((f) => model.calls[c]!.out[f]!.many).map((f) => ({ c, f })));
    for (const { c, f } of rows) if (model.calls[c]!.out[`${f}.${head}`] || model.calls[c]!.out[head]?.of === f) return `item.${head}`;
    return rows.length && /(^|_)id$/.test(head) ? 'item.id' : null;
  }
  if (model.shared[head] && model.shared[head]!.fields[rest[0]!]) { at.shared.add(head); return `${camel(head)}?.${rest.join('?.')}`; }
  const call = model.calls[head];
  if (!call) return null;
  const first = call.out[rest[0]!];
  if (head === answers) return `answer.${rest.join('.')}`;
  if (!first || !at.reads.includes(head)) return null;
  return first.many && rest.length > 1 ? `item.${rest.slice(1).join('.')}` : `${head}.value?.${rest.join('?.')}`;
}

const TEXTS = new Set(['text', 'long_text', 'id', 'date', 'time', 'moment', 'email', 'phone']);
const filled = (at: Scope, values: Record<string, string>, answers = '', into?: Record<string, CallField>): string => {
  const list = Object.keys(values).filter((name) => !into || !into[name]?.of).sort().map((name) => {
    const found = code(at, name, values[name]!, answers);
    if (found === null) return open(name, values[name]!);
    const f = into?.[name];
    const sure = f?.required && !f.many && !f.choices.length && TEXTS.has(f.type) && found.includes('?.') ? `${found} ?? ''` : found;
    return sure === name ? name : `${key(name)}: ${sure}`;
  });
  return list.length ? `{ ${list.join(', ')} }` : '';
};

/** `go.task_show({ task_id: answer.task.id })`, or '' when the button stays here. */
function jump(at: Scope, a: ActionRecord, answers = ''): string {
  const to = at.model.screens[a.leads_to];
  // "leads to" the page it stands on, with the thing it already shows: it stays, and only its view changes
  if (!to || (to.id === at.s.id && Object.entries(a.hands_over).every(([name, from]) => code(at, name, from) === name))) return '';
  // a screen is handed its route values; what goes into a shared value is set apart, by the sheet
  const taken = Object.fromEntries(to.needs.flatMap((n) => (a.hands_over[n.name] ? [[n.name, a.hands_over[n.name]!]] : n.required ? [[n.name, 'the sheet does not say']] : [])));
  at.used.add('go');
  return `go.${to.name}(${filled(at, taken, answers)})`;
}

/** What a load is given: a value of the address, what the person chose, today. A field that may be missing and is not known is left out. */
function asks(at: Scope, name: string): string {
  const call = at.model.calls[name]!;
  const sent = Object.values(at.s.actions).find((a) => a.call === name)?.sends ?? {};
  const list = top(call.in_order, call.in).flatMap((field) => {
    const f = call.in[field]!;
    if (at.s.needs.some((n) => n.name === field)) return [field];
    if (field === 'today' && f.type === 'date') { at.used.add('useToday'); return ['today']; }
    const known = sent[field] ? code(at, field, sent[field]!) : null;
    const found = known?.startsWith(`${name}.`) ? null : known; // not from its own answer
    if (found) return [`${key(field)}: ${found}${!f.required && /^(typed|form)\./.test(found) ? ' || undefined' : ''}`];
    return f.required ? [open(field, sent[field] ?? `${f.type}, the sheet does not say from where`)] : [];
  });
  return list.length ? `, { ${list.join(', ')} }` : '';
}

/** an input's type in the book -> its type in code and what stands in it before anything is known */
const START: Record<string, [type: string, empty: string]> = {
  yes_no: ['boolean', 'false'], switch: ['boolean', 'false'], number: ['number | null', 'null'], whole_number: ['number | null', 'null'], money: ['number | null', 'null'],
  date: ['string | null', 'null'], time: ['string | null', 'null'], picture: ['string | null', 'null'], file: ['string | null', 'null'],
};

/** The fixed pieces round the content, with their words: the way back, and what shows while and when a load did not come. */
function around(model: AppModel, s: ScreenModel, loads: string[]): string[] {
  const words = model.words[model.app.languages[0]!] ?? {};
  const has = (word: string) => word in words;
  const part = (kind: RegExp) => Object.entries(s.parts).filter(([k, p]) => p.word && (p.modes.some((m) => kind.test(m)) || kind.test(k))).map(([k, p]) => ({ id: k.startsWith(`${s.id}.`) ? k : `${s.id}.${k}`, word: p.word }))[0];
  const title = Object.entries(s.parts).find(([k, p]) => p.word && /(^|\.)title$/.test(k))?.[1].word;
  const ownBack = Object.entries(s.actions).find(([k]) => /(^|\.)(go_)?back$/.test(k));
  const filling = loads.filter((c) => Object.values(s.parts).some((p) => p.sources.some((x) => x.startsWith(`${c}.`))) || Object.values(s.inputs).some((i) => new RegExp(`\\b${c}\\b`).test(i.what)));
  const again = filling.length ? filling : loads.slice(0, 1); // the loads that fill the page
  const waiting = part(/(^|[._])loading$/);
  const failed = part(/(^|[._])(error|failed|load_failed|could_not_load)$/);
  const out: string[] = [];
  if (ownBack) out.push(`- the way back belongs in header={{ … back: { testID, label, onPress } }} of <Screen>: ${ownBack[0].startsWith(`${s.id}.`) ? '' : `${s.id}.`}${ownBack[0]}`);
  else if (!Object.values(model.roles).some((r) => r.main_places.includes(s.id)) && has('common.back')) out.push(`- the way back: header={{ ${title ? `title: say('${title}'), testID: '${s.id}.title', ` : ''}back: { testID: '${s.id}.back', label: say('common.back') } }} of <Screen>`);
  if (loads.length && waiting) out.push(`- while it loads: <Loading testID="${waiting.id}" label={say('${waiting.word}')} />`);
  if (loads.length && has('common.try_again')) out.push(`- when a load did not come: <CouldNotLoad ${failed ? `testID="${failed.id}" text={say('${failed.word}')}` : "text={say('<the sheet names it>')}"} again={{ testID: '${s.id}.try_again', label: say('common.try_again'), onPress: ${again.length > 1 ? `() => { ${again.map((c) => `void ${c}.again();`).join(' ')} }` : `${again[0]}.again`} }} />`);
  // the book sends the person on when the thing of this page is gone
  const [to] = screensNamed(model.screens, s.when_missing).filter((x) => x.id !== s.id && !x.needs.some((n) => n.required));
  const gone = loads.flatMap((c) => Object.entries(model.calls[c]!.errors).filter(([, e]) => e.status === 404 && s.needs.some((n) => model.calls[c]!.in[n.name])).map(([error]) => `${c}.code === '${error}'`));
  if (to && gone.length) out.push(`- when it is not there any more (the book: ${oneLine(s.when_missing)}): const gone = ${gone.join(' || ')}; useEffect(() => { if (gone) go.${to.name}(); }, [gone]);`);
  return out.length ? ['Around it, with the words that exist:', ...out] : [];
}

/** Where a main journey comes true something moves in the special style; check asks for it (checks/moments.ts). */
function moment(model: AppModel, s: ScreenModel): string[] {
  const here = mainJourneys(model).filter(([, j]) => momentScreen(model, j) === s.id).map(([, j]) => j);
  return here.slice(0, 1).map((j) => `The special moment of the app stands here, once: the journey "${j.name}" comes true (${oneLine(j.done_when.map((d) => d.text).join(' '))}). Put the one thing that shows it in <Appear motion="${specialStyle(model)}">…</Appear> from @kit.`);
}

export function wiring(model: AppModel, id: string): string {
  const s = model.screens[id];
  if (!s) return '';
  const actions = [...new Set([...s.order.actions.filter((k) => s.actions[k]), ...Object.keys(s.actions).sort()])].map((k) => ({ id: k.startsWith(`${s.id}.`) ? k : `${s.id}.${k}`, a: s.actions[k]! }));
  const sources = [...Object.values(s.parts).flatMap((p) => p.sources), ...actions.flatMap(({ a }) => [...Object.values(a.sends), ...Object.values(a.hands_over)])];
  const shown = new Set(sources.map((x) => x.split('.')[0]!));
  // a read that only a button asks for, and nothing shows, is sent by that button
  const reads = callsOf(model, s).filter((c) => !model.calls[c]!.writes && (shown.has(c) || !actions.some(({ a }) => a.call === c)));
  const inputs = [...new Set([...s.order.inputs.filter((k) => s.inputs[k]), ...Object.keys(s.inputs).sort()])].map((k) => {
    const i = s.inputs[k]!;
    const name = k.split('.').at(-1)!;
    const choices = actions.flatMap(({ a }) => Object.entries(a.sends).filter(([, from]) => from === `typed.${name}`).flatMap(([field]) => model.calls[a.call]?.in[field]?.choices ?? []));
    const range = shortRange(i.type, i.limits); // stepped, so it is never empty
    const [type, empty] = range ? ['number', String(range.min)] : choices.length ? [[...new Set(choices)].map((c) => `'${c}'`).join(' | ') + ' | null', 'null'] : START[i.type.replace(/[ -]/g, '_').toLowerCase()] ?? ['string', "''"];
    return { name, type, empty, range, id: k.startsWith(`${s.id}.`) ? k : `${s.id}.${k}`, word: i.word, from: /^(empty|nothing|none|blank|-|)\.?$/i.test(oneLine(i.starts_as)) ? '' : oneLine(i.starts_as) };
  });
  // a field that starts with something keeps apart what the person changed, so that new data never overwrites it
  const startsFilled = inputs.some((i) => i.from);
  const at: Scope = { model, s, shared: new Set(), used: new Set(['say', 'tid']), reads, typed: startsFilled ? 'form' : 'typed' };
  const loads = reads.map((c) => { at.used.add('useCall').add('server'); return `  const ${c} = useCall(server.${c}${asks(at, c)});`; });
  const first = (i: (typeof inputs)[number]): string => {
    // a plain value of the book stands as it is; a number the person emptied stays empty
    if (i.type === 'number | null' && /^\d+(\.\d+)?$/.test(i.from)) return `${key(i.name)}: typed.${i.name} === undefined ? ${i.from} : typed.${i.name}`;
    if (i.type === 'number' && /^\d+$/.test(i.from)) return `${key(i.name)}: typed.${i.name} ?? ${i.from}`;
    if (i.type.includes(`'${i.from}'`) && i.from) return `${key(i.name)}: typed.${i.name} ?? '${i.from}'`;
    return `${key(i.name)}: typed.${i.name} ?? ${i.empty}${i.from ? ` /* starts as: ${i.from.replaceAll('*/', '')} */` : ''}`;
  };
  const form = !inputs.length ? [] : startsFilled ? [
    `  const [typed, setTyped] = useState<{ ${inputs.map((i) => `${key(i.name)}?: ${i.type}`).join('; ')} }>({}); // only what the person changed`,
    `  const form = { ${inputs.map((i) => first(i)).join(', ')} };`,
  ] : [`  const [typed, setTyped] = useState<{ ${inputs.map((i) => `${key(i.name)}: ${i.type}`).join('; ')} }>({ ${inputs.map((i) => `${key(i.name)}: ${i.empty}`).join(', ')} });`];
  // the fields stand before the loads that are asked with them, and after the loads they start from
  const askedWith = loads.some((l) => /\b(typed|form)\./.test(l));
  const hooks: string[] = [];
  const touches: string[] = [];
  for (const { id: button, a } of actions) {
    const call = model.calls[a.call];
    const name = camel(button.slice(s.id.length + 1)) + (reads.includes(camel(button.slice(s.id.length + 1))) ? 'Action' : '');
    if (!call && /(sign|log)[ _]?out/i.test(`${button} ${a.label}`)) { at.used.add('session'); touches.push(`- ${button}: session.signOut(); ${jump(at, a)}`); continue; }
    if (!call) { touches.push(`- ${button}: ${jump(at, a) || (/(^|[._])back/.test(button) ? 'go.back()' : 'changes only this screen (useState)')}`); continue; }
    at.used.add('server');
    if (!call.writes) {
      const then = jump(at, a);
      touches.push(`- ${button}: ${reads.includes(a.call) ? `${a.call} loads again by itself when its values change; asked again with the same ones: ${a.call}.again()` : `await server.${a.call}(${filled(at, a.sends, '', call.in)})`}${then ? `, then ${then}` : ''}`);
      continue;
    }
    at.used.add('useAction');
    const row = Object.values(a.sends).some((x) => code(at, '', x)?.startsWith('item.'));
    const then = jump(at, a, a.call);
    const hook = `const ${name} = useAction(server.${a.call}, { id: '${button}'${row ? ', about: item.id' : ''}${then ? `, onDone: (${then.includes('answer.') ? 'answer' : ''}) => ${then}` : ''} });`;
    if (row) touches.push(`- ${button}, inside the component of one row: ${hook}`); else hooks.push(`  ${hook}`);
    touches.push(`- ${button}: ${name}.run(${filled(at, a.sends, '', call.in)}), busy={${name}.busy}, and <Outcome of={${name}} /> beside it`);
    // a jump after a failure, without an effect that watches the outcome: that one fails the lint rules
    const leaves = Object.values(a.failures).flatMap((f) => { const to = model.screens[f.leads_to]; return f.code && to && to.id !== s.id && !to.needs.some((n) => n.required) ? [`if (end?.code === '${f.code}') go.${to.name}();`] : []; });
    if (leaves.length) { at.used.add('go'); touches.push(`    after a failure the book leads on: onPress={() => ${name}.run(…).then((end) => { ${leaves.join(' ')} })}`); }
  }
  // a button in a row is told apart by its item, in its ID and for a screen reader
  const named = actions.filter(({ a }) => a.word).map(({ id: button, a }) => {
    const row = /\b(each|every) (row|card|line|item)\b/i.test(a.stands) || [...Object.values(a.sends), ...Object.values(a.hands_over)].some((x) => code(at, '', x)?.startsWith('item.'));
    return `- ${row ? `testID={tid('${button}', item.id)}` : button}: say('${a.word}')${row ? ', followed by the name of the item' : ''}`;
  });
  const stepped = inputs.flatMap((i) => (i.range ? [`- ${i.id}: set with two buttons, never typed: the kit's part for a small number, else <Stepper testID="${i.id}" label={${i.word ? `say('${i.word}')` : '…'}} min={${i.range.min}} max={${i.range.max}}${i.range.step === 1 ? '' : ` step={${i.range.step}}`} … />`] : []));
  const today = at.used.has('useToday') ? ['  const today = useToday();'] : [];
  const shared = [...at.shared].sort().map((n) => { at.used.add('useShared'); return `  const ${camel(n)} = useShared('${n}');`; });
  const values = s.needs.length ? `{ ${s.needs.map((n) => n.name).join(', ')} }: RouteValues['${s.name}']` : '';
  return [
    '```tsx',
    ...(form.length ? ["import { useState } from 'react';"] : []),
    `import { ${[...at.used].sort().join(', ')} } from '@runtime';`,
    `import { Screen, Column, Txt${hooks.length || touches.some((t) => t.includes('<Outcome')) ? ', Outcome' : ''}${loads.length ? ', Loading, CouldNotLoad' : ''} } from '@kit'; // and the kit parts you use`,
    ...(values ? ["import type { RouteValues } from '@generated/routes';"] : []),
    '', `export default function ${pascal(s.name)}(${values}) {`,
    ...today, ...shared, ...(askedWith ? [...form, ...loads] : [...loads, ...form]), ...hooks,
    '```',
    ...(touches.length ? ['What each touch does:', ...touches] : []),
    ...(stepped.length ? ['Small numbers:', ...stepped] : []),
    ...(named.length ? ['The words of each button, in its label or in what it shows; check looks for them:', ...named] : []),
    ...around(model, s, reads),
    ...moment(model, s),
  ].join('\n');
}
