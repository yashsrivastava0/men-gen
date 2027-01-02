/** The screen worker (examples too): every part, input and button of the sheet, plain and working (design 2.10, 5.2). */
import { mainJourneys, momentScreen, specialStyle } from '../../checks/moments.ts';
import type { ActionRecord, AppModel, FieldType, ScreenModel, TaskRecord } from '../../contracts/index.ts';
import { fullId } from '../../generators/app/ids.ts';
import { choicesHanded, needsOf } from '../../generators/app/routes.ts';
import { placesOf } from './once.ts';
import { fieldOf, kindOf, type InputKind } from './screen-inputs.ts';
import { emptyOf, ScreenScope, shown, Words, type Here, type ListRef } from './screen-values.ts';
import { camel, dot, file, key, pascal, q, safe, tail } from './text.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function screen(model: AppModel, task: TaskRecord): PracticeAnswer {
  const ids = [...new Set(task.screen ? [task.screen] : task.screens)].filter((id) => model.screens[id]).sort();
  const made = ids.map((id) => ({ id, ...screenFile(model, model.screens[id]!) }));
  const names = ids.map((id) => model.screens[id]!.title || id).join(', ');
  // which mode is showing is said in the book's own words, and plain code cannot read them: every part is drawn at once
  const modes = ids.filter((id) => Object.keys(model.screens[id]!.modes).length)
    .map((id) => `${id} shows the parts of all its modes at once (${Object.keys(model.screens[id]!.modes).sort().join(', ')}), and one mode only when the address names it: a practice build cannot tell the mode from the data.`);
  const written = answer(made.map((m) => ({ path: `frontend/screens/${m.id}/Screen.tsx`, content: m.content })), `${names}: every part, field and button of the sheet is there.`, {
    assumptions: [...modes, ...made.flatMap((m) => m.left)],
    states: { loading: 'its own line while the first answer is on its way', empty: 'its own line for a list with no rows', error: 'a line and "again"', offline: 'a line on top; what was loaded stays' },
  });
  // a label nobody wrote a word for may not be typed into the code; a real model asks for the word
  const words = new Words(model);
  const unnamed = ids.flatMap((id) => Object.keys(model.screens[id]!.inputs).filter((name) => !labelWord(words, model.screens[id]!, name)).map((name) => model.screens[id]!.inputs[name]!.label || fullId(id, name)));
  if (!unnamed.length) return written;
  return { ...written, cannot: { reason: 'blocked_by_fault', explanation: `A practice build cannot make this screen: the app has no text for the label of ${unnamed.join(', ')}. A real model builds it.`, tried: 'Read the sheet of the screen in the app model.' } };
}

interface Drawn { page: string[]; hooks: string[]; rows: Map<ListRef, { body: string[]; hooks: string[] }>; left: string[] }

export function screenFile(model: AppModel, s: ScreenModel): { content: string; left: string[] } {
  const scope = new ScreenScope(model, s);
  const words = new Words(model);
  const out: Drawn = { page: [], hooks: [], rows: new Map(), left: [] };
  const id = (name: string): string => fullId(s.id, name);
  const inOrder = <T>(record: Record<string, T>, order: string[]): [string, T][] =>
    [...new Set([...order.filter((k) => Object.hasOwn(record, k)), ...Object.keys(record).sort()])].map((k) => [k, record[k]!]);
  const speak = (word: string, here: Here, sources: string[] = []): string => words.say(word, (name) => {
    const source = sources.find((x) => x.split('.').at(-1) === name);
    const found = (source ? scope.value(source, here) : null) ?? scope.byName(name, here) ?? (sources.length === 1 ? scope.value(sources[0]!, here) : null);
    return found ? shown(found) : 'null';
  });
  const rowsOf = (list: ListRef) => {
    if (!out.rows.has(list)) out.rows.set(list, { body: [], hooks: [] });
    return out.rows.get(list)!;
  };
  const listName = (list: ListRef): string => `${pascal(list.call)}${pascal(list.list)}Row`;
  const testId = (full: string, here: Here): string => (here.row ? `{tid(${q(full)}, ${rowKey(here.row)})}` : `"${full}"`);

  // parts
  for (const [name, part] of inOrder(s.parts, s.order.parts)) {
    const list = part.sources.map((x) => scope.listOf(x)).find(Boolean) ?? null;
    const here: Here = list ? { row: list } : {};
    const target = list ? rowsOf(list).body : out.page;
    const word = words.key(part.word, id(name), part.says);
    // a part of some modes only is left out when the address names another one; without a name every part is drawn
    const draw = (to: string[], element: string): number => to.push(part.modes.length
      ? `{!standInMode || ${part.modes.length === 1 ? `standInMode === ${q(part.modes[0]!)}` : `[${part.modes.map(q).join(', ')}].includes(standInMode)`} ? ${element} : null}`
      : element);
    // an empty line is not drawn, and a mode names its parts whether or not there is a value to show
    const filled = (inner: string): string => (part.modes.length ? `String((${inner}) ?? '') || '—'` : inner);
    const found = part.sources.map((x) => scope.value(x, here)).find((v) => v && !['yes_no', 'record', 'place', 'other', 'picture'].includes(v.type) && !v.many);
    // the demo rows may have no picture, and then a stand-in holds its place, as it does in a finished app
    const picture = part.sources.map((x) => scope.value(x, here)).some((v) => v?.type === 'picture');
    if (word) draw(target, `<Txt testID=${testId(id(name), here)}>{${filled(speak(word, here, part.sources))}}</Txt>`);
    else if (found) draw(target, `<Txt testID=${testId(id(name), here)}>{${filled(shown(found))}}</Txt>`);
    else {
      draw(target, part.modes.length || picture ? `<Txt testID=${testId(id(name), here)}>{'—'}</Txt>` : `<Column testID=${testId(id(name), here)} />`);
      out.left.push(picture ? `${id(name)} is a stand-in: a practice screen draws no picture.` : `${id(name)} is an empty place: the model has no word and no value for it that this screen can read.`);
    }
    // a part that is the list itself ("each row shows …"): one line for each row, of what a person can read in it
    for (const rows of part.sources.map((x) => scope.wholeList(x)).filter((x): x is ListRef => x !== null)) {
      const texts = scope.rowTexts(rows);
      if (texts.length) draw(rowsOf(rows).body, `<Txt testID={tid(${q(id(name))}, ${rowKey(rows)})}>{${filled(`[${texts.map(shown).join(', ')}].filter(Boolean).join(' · ')`)}}</Txt>`);
    }
  }

  // inputs
  const kinds: [string, InputKind][] = [];
  for (const [name, input] of inOrder(s.inputs, s.order.inputs)) {
    const short = tail(id(name));
    const word = labelWord(words, s, name);
    if (!word) out.left.push(`${id(name)}: the model has no word for its label.`);
    const kind = kindOf(model, s, scope, short, input);
    kinds.push([short, kind]);
    out.page.push(fieldOf(id(name), short, word ? speak(word, {}) : q(input.label), kind, input, words));
  }

  // buttons
  for (const [name, action] of inOrder(s.actions, s.order.actions)) {
    const list = [...Object.values(action.sends), ...Object.values(action.hands_over)].map((x) => scope.listOf(x)).find(Boolean)
      ?? (action.leads_to ? scope.listFor(action.leads_to) : null);
    const here: Here = list ? { row: list } : {};
    const target = list ? rowsOf(list) : { body: out.page, hooks: out.hooks };
    const word = words.key(action.word, id(name), action.label);
    // a whole row that opens something has no words of its own: it is read by the first text of the row
    const rowName = list && scope.rowText(list);
    if (!word && !rowName) out.left.push(`${id(name)}: the model has no word on it.`);
    const label = word ? speak(word, here) : rowName ? `String(item.${rowName} ?? '')` : q(action.label);
    buttonOf(model, scope, words, speak, { id: id(name), short: camel(tail(id(name)).replaceAll('.', '_')), action, here, label, testID: testId(id(name), here), list }, target, out.left);
  }

  return { content: whole(model, s, scope, words, out, kinds, listName), left: out.left };
}

const rowKey = (list: ListRef): string => (list.key ? dot('item', list.key) : 'at');

/** The word a field is labelled with: its own, else that of the part the book names as its prompt, or that names the field. */
function labelWord(words: Words, s: ScreenModel, name: string): string | null {
  const input = s.inputs[name]!;
  const own = words.key(input.word, fullId(s.id, name), input.label);
  if (own) return own;
  const short = (key: string): string => tail(fullId(s.id, key));
  const named = (text: string, key: string): number => text.search(new RegExp(`\\b${short(key)}\\b`));
  const prompts = Object.entries(s.parts)
    .filter(([key, part]) => part.word && (named(input.what, key) >= 0 || named(part.what, name) >= 0))
    // the one the field itself names first
    .sort(([a], [b]) => ((named(input.what, a) + 1 || Infinity) - (named(input.what, b) + 1 || Infinity)) || a.localeCompare(b));
  const found = prompts.map(([key, part]) => words.key(part.word, fullId(s.id, key), part.says)).find((word) => word && words.plain(word));
  return found ?? null;
}

interface Button { id: string; short: string; action: ActionRecord; here: Here; label: string; testID: string; list: ListRef | null }

const UNSAID = { answer_lost: 'We did not hear back. Try again.', no_internet: 'No internet. Try again when you are online.' };

function buttonOf(model: AppModel, scope: ScreenScope, words: Words, speak: (w: string, here: Here) => string, b: Button, target: { body: string[]; hooks: string[] }, left: string[]): void {
  const { action, here } = b;
  const call = action.call ? model.calls[action.call] : undefined;
  const grey = action.works_when.findIndex((w) => /connect|internet|online/i.test(w.condition));
  const reason = grey < 0 ? null : words.ending(b.id, `not_${grey + 1}`, action.works_when[grey]!.says_otherwise);
  // "leads to" the page it is on, with nothing new for it: one stays, and what was typed and said stays too
  const self = b.id.split('.')[0]!;
  const to = action.leads_to === self && !Object.keys(action.hands_over).length ? '' : action.leads_to;
  const jump = to ? jumpOf(model, scope, to, action.hands_over, call?.writes ? { ...here, answered: action.call } : here) : null;
  if (to && !jump) left.push(`${b.id} does not open ${action.leads_to}: a value that screen needs is not known here.`);
  if (!call) {
    const back = /^(back|go back)$/i.test(action.label) || /(^|\.)back$/.test(b.id);
    if (!jump && !back) left.push(`${b.id} only says its own words: the model gives it no call and no screen to open.`);
    target.body.push(`<ButtonBase testID=${b.testID} label={${b.label}} onPress={() => ${back && !jump ? 'go.back()' : jump ?? `announce(${b.label})`}} />`);
    return;
  }
  if (!call.writes) {
    // a button that reads: it asks again, as a press and not as a refresh, then goes on
    const again = scope.reads.includes(action.call) ? `${ScreenScope.readVar(action.call)}.again()` : `server.${action.call}()`;
    target.body.push(`<ButtonBase testID=${b.testID} label={${b.label}} onPress={async () => { await ${again}; ${jump && !jump.includes('value?') ? `${jump}; ` : ''}}} />`);
    return;
  }
  const sent: string[] = [];
  for (const [name, f] of Object.entries(call.in)) {
    if (f.of) continue;
    if (name === 'changed_fields') { sent.push(`${name}: Object.keys(typed)`); continue; }
    // a yes or no the button itself says ('fixed' in the book): yes for the one that confirms, such as "add a second one"
    if (action.sends[name] === 'fixed' && f.type === 'yes_no') { sent.push(`${key(name)}: ${/second|confirm|anyway|yes/i.test(b.id.split('.').at(-1)!)}`); continue; }
    const found = (action.sends[name] ? scope.fixed(action.sends[name]) ?? scope.value(action.sends[name], here) : null) ?? (name === call.key_field ? null : scope.byName(name, here));
    if (found) sent.push(`${key(name)}: ${found.code}${f.required && !found.many ? ` ?? ${f.choices.length ? q(f.choices[0]!) : emptyOf(f.type)}` : ''}`);
    else if (f.required && name !== call.key_field) left.push(`${b.id} cannot fill "${name}" of ${action.call}: ${action.sends[name] ? `"${action.sends[name]}" is not on this screen` : 'the model does not say from where'}.`);
  }
  const about = b.list ? `, about: ${rowKey(b.list)}` : '';
  target.hooks.push(`const ${b.short} = useAction(server.${action.call}, { id: ${q(b.id)}${about}${jump ? `, onDone: (${jump.includes('value?') ? 'value' : ''}) => ${jump}` : ''} });`);
  const ends = Object.entries(action.failures).flatMap(([, f]) => {
    const to = f.leads_to && f.leads_to !== self ? jumpOf(model, scope, f.leads_to, {}, here) : null;
    return to && f.code ? [`if (end?.code === ${q(f.code)}) ${to};`] : [];
  });
  const run = `${b.short}.run(${sent.length ? `{ ${sent.join(', ')} } as never` : ''})`;
  target.body.push(`<ButtonBase testID=${b.testID} label={${b.label}} busy={${b.short}.busy}${reason ? ` blocked={online ? null : ${speak(reason, here)}}${grey ? ` reasonNumber={${grey + 1}}` : ''}` : ''} onPress={${ends.length ? `async () => { const end = await ${run}; ${[...new Set(ends)].join(' ')} }` : `() => ${run}`}} />`);
  const said: string[] = [];
  const add = (suffix: string, at: string, text: string): void => {
    const word = words.key('', at, text);
    if (word && !said.some((x) => x.startsWith(`${key(suffix)}:`))) said.push(`${key(suffix)}: ${speak(word, here)}`);
  };
  add('done', `${b.id}.done`, action.says);
  for (const [name, f] of Object.entries(action.failures)) add(f.code || name.split('.').at(-1)!, fullId(b.id, name), f.says);
  // without a connection the run ends at once with "no_internet", so the button stays touchable and then says so
  for (const [suffix, text] of [['answer_lost', action.answer_lost], ['no_internet', action.no_internet]] as const) {
    const word = words.ending(b.id, suffix, text);
    // a book can say what happens and give the app no sentence for it: the book's own "Says: …" then, else a plain one
    if (word) said.push(`${suffix}: ${speak(word, here)}`);
    else if (text) said.push(`${suffix}: ${q(/^says:\s*(.+)$/is.exec(text)?.[1] ?? UNSAID[suffix])}`);
  }
  if (said.length) target.body.push(`<Said of={${b.short}} words={{ ${said.join(', ')} }} />`);
}

/** `go.task_show({ task_id: … })`, or null when a value the other screen needs is not known here. */
function jumpOf(model: AppModel, scope: ScreenScope, to: string, given: Record<string, string>, here: Here): string | null {
  const place = placesOf(model).find((p) => p.screen.id === to);
  if (!place) return null;
  const values: string[] = [];
  for (const need of needsOf(place)) {
    const found = (given[need.name] ? scope.value(given[need.name]!, here) : null) ?? (need.required ? scope.byName(need.name, here) : null);
    // nothing chosen yet is no value the next screen knows: the first one goes along then, as it does to a call
    const [first] = need.type === 'choice' ? choicesHanded(model, place.screen, need.name) : [];
    if (found && first !== undefined) values.push(`${key(need.name)}: ${found.code} || ${need.required ? q(first) : 'undefined'}`);
    else if (found) values.push(`${key(need.name)}: ${found.code} ?? ${need.required ? emptyOf(need.type) : 'undefined'}`);
    else if (need.required) return null;
  }
  return `go.${place.route}(${values.length ? `{ ${values.join(', ')} }` : needsOf(place).length ? '{}' : ''})`;
}

// ------------------------------------------------------------------ the file

function whole(model: AppModel, s: ScreenModel, scope: ScreenScope, words: Words, out: Drawn, kinds: [string, InputKind][], listName: (l: ListRef) => string): string {
  const title = words.key('', `${s.id}.title`, s.title) ?? words.key(`${s.name}.title`, s.id, s.title);
  const moment = (test: RegExp): { id: string; word: string | null } | null => {
    const found = Object.entries(s.moments).sort(([a], [b]) => (a < b ? -1 : 1)).find(([k, m]) => test.test(k) || test.test(m.question));
    if (!found) return null;
    const full = /^SCR-\d+\./.test(found[0]) ? found[0] : `${s.id}.m.${found[0].replace(/^m\./, '')}`;
    return { id: full, word: words.key('', full, found[1].says) };
  };
  const line = (when: string, m: { id: string; word: string | null } | null, fallback: string | null, more = ''): string | null => {
    const word = m?.word ?? fallback;
    if (!word && !m) return null;
    const text = word ? `<Txt${m ? ` testID="${m.id}"` : ''} live>{${words.say(word, () => 'null')}}</Txt>` : `<Column testID="${m!.id}" />`;
    return `{${when} ? <>${text}${more}</> : null}`;
  };
  const main = scope.lists[0]?.call ?? scope.reads.find((r) => model.calls[r]!.path !== '/me') ?? scope.reads[0];
  const mainVar = main ? ScreenScope.readVar(main) : '';
  const states = [
    line('!online', moment(/no_internet|offline/), words.named(/(^|\.)(no_internet|offline)$/)),
    main ? line(`${mainVar}.state === 'loading' && !${mainVar}.value`, moment(/loading|opening/), words.named(/(^|\.)loading$/)) : null,
    main ? line(`${mainVar}.state === 'failed'`, moment(/load_failed|failed/), words.named(/(^|\.)(load_failed|could_not_load|failed)$/)) : null,
  ].filter((x): x is string => x !== null);
  const lists = [...out.rows].map(([list]) => {
    const rows = `${ScreenScope.readVar(list.call)}.value?.${list.list}`;
    return `{(${rows} ?? []).map((item, at) => <${listName(list)} key={${list.key ? `String(${rowKey(list)})` : 'at'}} item={item} at={at} page={${ScreenScope.readVar(list.call)}.value}${scope.needs.length ? ' values={values}' : ''} />)}`;
  });
  const empty = [...out.rows].slice(0, 1).map(([list]) => {
    const read = `${ScreenScope.readVar(list.call)}.value`;
    return line(`${read} && ${read}.${list.list}.length === 0`, moment(/empty|nothing|none/), null);
  }).filter((x): x is string => x !== null);
  const page = [
    title && !Object.keys(s.parts).some((p) => /title|heading/.test(p)) ? `<Txt role="title" heading={1}>{${words.say(title, (n) => { const f = scope.byName(n, {}); return f ? shown(f) : 'null'; })}}</Txt>` : null,
    ...states, ...out.page, ...lists, ...empty,
  ].filter((x): x is string => x !== null);

  // the special moment of a main journey that comes true here (the check BK-moment asks for it)
  if (page.length && mainJourneys(model).some(([, journey]) => momentScreen(model, journey) === s.id)) page[0] = `<Appear motion="${specialStyle(model)}">${page[0]}</Appear>`;
  const rowParts = [...out.rows].map(([list, row]) => rowOf(list, listName(list), row, scope));
  const reads = scope.reads.map((call) => `const ${ScreenScope.readVar(call)} = useCall(server.${call}${scope.readInputs(call) ? `, ${scope.readInputs(call)} as never` : ''});`);
  const form = kinds.length ? [
    `const [typed, setTyped] = useState<Typed>({});`,
    `const form = { ${kinds.map(([name, k]) => `${key(name)}: ${dot('typed', name)} ?? ${k.start ? `${k.start} ?? ` : ''}${k.empty}`).join(', ')} };`,
  ] : [];
  const body = [...reads, ...form, ...out.hooks];
  const text = [...body, ...page, ...rowParts].join('\n');
  const uses = (name: string, inText = text): boolean => new RegExp(`(?<![\\w.'"-])${name}\\b`).test(inText);
  const own = [...body, ...page].join('\n');
  const before = [
    uses('online', own) ? 'const online = useInternet();' : null,
    uses('today', own) ? 'const today = useToday();' : null,
    uses('standInMode', own) ? 'const standInMode = useStandInMode();' : null,
    ...sharedHooks(model, own),
  ].filter((x): x is string => x !== null);
  const kit = ['Appear', 'ButtonBase', 'Choice', 'Column', 'DateField', 'Field', 'LongField', 'NumberField', 'Picker', 'Stepper', 'Switch', 'TimeField', 'Txt'].filter((n) => text.includes(`<${n} `) || text.includes(`<${n}>`) || (n === 'Txt' && text.includes('<Said ')));
  const fromBase = [...kit.filter((n) => Object.hasOwn(model.components, n)), ...(Object.hasOwn(model.components, 'Screen') ? ['Screen as Page'] : [])];
  const fromKit = [...kit.filter((n) => !Object.hasOwn(model.components, n)), ...(Object.hasOwn(model.components, 'Screen') ? [] : ['Screen as Page'])];
  const hooks = [...before, ...body].join('\n');
  const runtime = ['announce', 'format', 'go', 'say', 'server', 'tid', 'useAction', 'useCall'].filter((n) => uses(n));
  for (const [n, test] of [['useInternet', /useInternet\(/], ['useShared', /useShared\(/], ['useToday', /useToday\(/], ['useStandInMode', /useStandInMode\(/]] as const) if (test.test(`${hooks}\n${text}`)) runtime.push(n);
  const usesValues = /(?<![\w.'"-])values\b/.test(own);
  return file([
    `/** ${s.id}: ${safe(s.job)} */`,
    kinds.length ? "import { useState } from 'react';" : null,
    fromKit.length ? `import { ${fromKit.join(', ')} } from '@kit';` : null,
    fromBase.length ? `import { ${fromBase.join(', ')} } from '../../base';` : null,
    runtime.length ? `import { ${runtime.sort().join(', ')} } from '@runtime';` : null,
    out.rows.size ? "import type { CallTypes } from '@generated/calls';" : null,
    scope.needs.length && (usesValues || rowParts.length) ? "import type { RouteValues } from '@generated/routes';" : null,
    '',
    ...(kinds.length ? ['/** What a person changed; a field that is not here still shows what was saved. */', `interface Typed { ${kinds.map(([name, k]) => `${key(name)}?: ${k.type}`).join('; ')} }`, ''] : []),
    `export default function Screen(${usesValues || (scope.needs.length && rowParts.length) ? `values: RouteValues[${q(s.name)}]` : ''}) {`,
    ...[...before, ...body].map((l) => `  ${l}`),
    '  return (',
    `    <Page testID="${s.id}">`,
    ...page.map((l) => `      ${l}`),
    '    </Page>',
    '  );',
    '}',
    '',
    ...rowParts,
    ...(text.includes('<Said ') ? [
      '/** The sentence of the book for what came back, with its own ID. */',
      'function Said({ of, words }: { of: { outcome: { id: string; suffix: string } | null }; words: Record<string, string> }) {',
      '  const text = of.outcome ? words[of.outcome.suffix] : undefined;',
      '  return of.outcome && text ? <Txt testID={of.outcome.id} live>{text}</Txt> : null;',
      '}',
    ] : []),
  ]);
}

function sharedHooks(model: AppModel, text: string): string[] {
  return Object.keys(model.shared).sort().filter((name) => new RegExp(`\\b${ScreenScope.sharedVar(name)}\\b`).test(text))
    .map((name) => `const ${ScreenScope.sharedVar(name)} = useShared(${q(name)});`);
}

function rowOf(list: ListRef, name: string, row: { body: string[]; hooks: string[] }, scope: ScreenScope): string {
  const text = [...row.hooks, ...row.body].join('\n');
  const uses = (word: string): boolean => new RegExp(`(?<![\\w.'"-])${word}\\b`).test(text);
  const out = `CallTypes[${q(list.call)}]['out']`;
  const hooks = [uses('online') ? 'const online = useInternet();' : null, uses('today') ? 'const today = useToday();' : null, uses('standInMode') ? 'const standInMode = useStandInMode();' : null, ...sharedHooks(scope.model, text), ...row.hooks].filter((x): x is string => x !== null);
  const given = ['item', 'at', 'page', 'values'].filter((word) => uses(word));
  return file([
    `/** One row of ${list.list}. */`,
    `function ${name}(${given.length ? `{ ${given.join(', ')} }` : '_row'}: { item: ${out}[${q(list.list)}][number]; at: number; page: ${out} | null${scope.needs.length ? `; values: RouteValues[${q(scope.screen.name)}]` : ''} }) {`,
    ...hooks.map((l) => `  ${l}`),
    '  return (',
    '    <Column gap={0.5} pad={0.5}>',
    ...row.body.map((l) => `      ${l}`),
    '    </Column>',
    '  );',
    '}',
    '',
  ]);
}

export type { FieldType };
