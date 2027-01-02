/** The test writer: one test for the main action of a screen and one for each named failure (design 7.7, 7.8). */
import { neededTests, seldomButtons } from '../../checks/checklist.ts';
import { onlyByTouch } from '../../checks/typed/index.ts';
import type { ActionRecord, AppModel, ScreenModel, TaskRecord } from '../../contracts/index.ts';
import { fullId } from '../../generators/app/ids.ts';
import { kindOf } from './screen-inputs.ts';
import { ScreenScope, Words } from './screen-values.ts';
import { pathNames, personThing, senseOf, targetState } from './sense.ts';
import { areaTests } from './test-areas.ts';
import { demoIdFor, keptValue, needsOfScreen, otherRecords, ownValue, rowOfPage, stage, type Pick, type Stage } from './test-stage.ts';
import { file, q, safe, sorted, tail } from './text.ts';
import { answer, type PracticeAnswer, type PracticeFile } from './types.ts';

const MOST_FAILURES = 4;

/** `before`: inside a change, the app as it is now. A new test must fail on it (design 8.5, Tests). */
export function testWriter(model: AppModel, task: TaskRecord, before?: AppModel): PracticeAnswer {
  if (task.area) return areaTests(model, task.area);
  const ids = [...new Set(task.screen ? [task.screen] : task.screens)].filter((id) => model.screens[id]).sort();
  const files = ids.flatMap((id) => {
    const own = screenTests(model, model.screens[id]!);
    const shown = before && task.change ? changeTest(before, model, model.screens[id]!) : null;
    // in the screen's own file, which this writer writes whole: a later change drops the old lines with it
    return shown ? own.map((f) => (f.path.endsWith('/screen.spec.ts') ? { ...f, content: `${f.content}\n${shown}\n` } : f)) : own;
  });
  const count = files.reduce((n, f) => n + (f.content.match(/^test\(/gm)?.length ?? 0), 0);
  return answer(files, `${count} necessary tests for ${ids.join(', ')}.`, {
    assumptions: ['A practice test proves that a call is made and that a named failure is told; it does not check the sentences of the book.'],
  });
}

/**
 * What shows that a screen does its work, so that it fails where the parts are only drawn: its main action, else what it
 * reads, else its way on. Null when the sheet has none of these.
 */
export function proofOfWork(model: AppModel, s: ScreenModel): { state: Record<string, unknown>; phone: string; body: string[] } | null {
  const on = stage(model, s);
  const scope = new ScreenScope(model, s);
  const ready: Ready = { base: 'typical', now: `${model.app.story_day}T09:00:00Z`, user: on.user, ...(on.rows ? { rows: on.rows } : {}), route: { name: s.name, values: on.values } };
  const name = mainAction(model, s, scope, ready, on.pick);
  const action = name ? s.actions[name]! : null;
  const own = name ? buttonState(model, s, name, ready, on.pick)?.state : undefined;
  const typing = action ? typeAll(model, s, scope, action, startsFilled(model, s, (own ?? ready).route.values)) : null;
  const shown = shownProof(model, s, scope, on.user);
  const jump = ordered(s).find((a) => !s.actions[a]!.call && away(model, s, s.actions[a]!.leads_to));
  let body: string[];
  if (action && typing) {
    const target = touched(model, scope, action, on.pick, (own ?? ready).route.values);
    const id = fullId(s.id, name!);
    body = [...typing, `  await phone.id(${q(typeof target !== 'string' ? id : `${id}:${target}`)}).click();`, '  await world.idle();',
      `  const sent = await world.calls(${q(action.call)});`, '  expect(sent.length).toBe(1);', "  expect(sent[0]!.result).toBe('ok');"];
  } else if (shown) body = shown.body;
  else if (jump) body = goesOn(model, s, scope, jump, on);
  else return null;
  const { route, about: _, ...state } = (action && typing ? own : undefined) ?? ready;
  return { state, phone: `  const phone = await world.phone(${on.user === null ? 'null' : q(on.user)});\n  await phone.open(${q(s.name)}, ${JSON.stringify(route.values)});`, body };
}

/** Whether a press leaves this screen for another one: a test that it "opens" the page it is on would prove nothing. */
const away = (model: AppModel, s: ScreenModel, to: string): boolean => to !== s.id && !!model.screens[to];

/**
 * What a page proves without a press: it asks for what it shows (a screen asks by itself, so it is not counted as a
 * press). The person's own record is also asked by the app around the page, so there a value of theirs stands on it.
 */
function shownProof(model: AppModel, s: ScreenModel, scope: ScreenScope, user: string | null): { says: string; body: string[] } | null {
  const person = personThing(model);
  // the app opens on its first screen: what that one asks for is asked whether this page works or not
  const before = new Set(Object.values(model.roles).map((r) => r.first_screen).filter((id) => id && id !== s.id && model.screens[id]).flatMap((id) => new ScreenScope(model, model.screens[id!]!).reads));
  const read = scope.reads.find((r) => !before.has(r) && senseOf(model, model.calls[r]!).thing !== person);
  if (read) return { says: `asks ${read}`, body: [`  expect((await world.allCalls(${q(read)})).length).toBeGreaterThan(0);`] };
  for (const [name, part] of sorted(s.parts)) {
    if (part.modes.length) continue;
    for (const source of part.sources) {
      const field = source.split('.').at(-1)!;
      const value = scope.value(source, {}) ? ownValue(model, user, field) : undefined;
      if (typeof value === 'string') return { says: `shows the ${field}`, body: [`  await expect(phone.id(${q(fullId(s.id, name))})).toContainText(${q(value)});`] };
    }
  }
  return null;
}

const ordered = (s: ScreenModel): string[] => [...s.order.actions.filter((a) => s.actions[a]), ...Object.keys(s.actions).filter((a) => !s.order.actions.includes(a)).sort()];

function screenTests(model: AppModel, s: ScreenModel): PracticeFile[] {
  const on = stage(model, s);
  const scope = new ScreenScope(model, s);
  const words = new Words(model);
  const line = Object.keys(s.tests).sort()[0];
  const state: Ready = { about: `The typical demo rows; ${s.title || s.id} is open.`, base: 'typical', now: `${model.app.story_day}T09:00:00Z`, user: on.user, ...(on.rows ? { rows: on.rows } : {}), route: { name: s.name, values: on.values } };
  const name = mainAction(model, s, scope, state, on.pick);
  const main = name ? buttonState(model, s, name, state, on.pick) : null;
  const open = [
    `  await world.load('${s.id}/${main?.named ?? 'ready'}');`,
    `  const phone = await world.phone(${on.user === null ? 'null' : q(on.user)});`,
    `  await phone.open(${q(s.name)}, ${JSON.stringify(main?.state.route.values ?? on.values)});`,
  ];
  // a stand-in cannot test each line, so its first test names every line that may not be left out
  const needed = neededTests(model, s).map((n) => n.id);
  const tests: string[] = [];
  const add = (id: string, says: string, body: string[]): void => {
    tests.push([`// ${[id, line, ...(tests.length ? [] : needed)].filter(Boolean).join(', ')}`, `test(${q(`${id} ${says}`)}, async ({ world }) => {`, ...open, ...body, '});'].join('\n'));
  };
  if (name) {
    const action = s.actions[name]!;
    const id = fullId(s.id, name);
    const opened = main?.state.route.values ?? on.values;
    const target = touched(model, scope, action, on.pick, opened);
    const typing = typeAll(model, s, scope, action, startsFilled(model, s, opened));
    const press = [...(typing ?? []), `  await phone.id(${q(typeof target !== 'string' ? id : `${id}:${target}`)}).click();`, '  await world.idle();'];
    if (typing) add(id, `sends ${action.call} once`, [...press, `  const sent = await world.calls(${q(action.call)});`, '  expect(sent.length).toBe(1);', "  expect(sent[0]!.result).toBe('ok');"]);
    let made = 0;
    for (const [f, failure] of sorted(action.failures)) {
      if (!failure.code || failure.code === 'not_valid' || made >= MOST_FAILURES) continue;
      const full = fullId(id, f);
      const goes = away(model, s, failure.leads_to);
      if (!goes && !words.key('', full, failure.says)) continue;
      made += 1;
      add(full, goes ? `opens ${failure.leads_to}` : 'is told on the page', [
        `  await world.fail(${q(action.call)}, ${q(failure.code)});`, ...press,
        goes ? `  expect((await phone.screen()).screen).toBe(${q(failure.leads_to)});` : `  await expect(phone.id(${q(`${id}.${failure.code}`)})).toBeVisible();`,
      ]);
    }
  }
  for (const mode of Object.keys(s.modes).sort()) {
    const body = onlyByTouch(model, s.id, mode) ? touchTest(model, s, scope, mode, startsFilled(model, s, main?.state.route.values ?? on.values), on.pick,
      (a) => a === name || !buttonState(model, s, a, state, on.pick)) : null; // the others need a world of their own
    if (body) add(`${s.id}.mode.${mode}`, 'comes by touching', body);
  }
  const shown = shownProof(model, s, scope, on.user);
  if (!tests.length && shown) add(s.id, shown.says, shown.body);
  const jump = ordered(s).find((a) => !s.actions[a]!.call && away(model, s, s.actions[a]!.leads_to));
  if (!tests.length && jump) add(fullId(s.id, jump), `opens ${s.actions[jump]!.leads_to}`, goesOn(model, s, scope, jump, on));
  const part = Object.keys(s.parts).sort()[0];
  if (!tests.length) add(s.id, 'is on the screen', [`  await expect(phone.id(${q(part ? fullId(s.id, part) : s.id)}).first()).toBeAttached();`]);
  // for the check that other data changes what is shown: another demo person, else another record, else more rows
  const other = stage(model, s, on.user ?? '');
  // one who has nothing to hand to a page that needs something is no second look at it: more rows are, then
  const needs = needsOfScreen(model, s.id).filter((n) => n.required);
  // a page about a record that everybody sees (a plant of the shop) is the same for both: another record is opened then
  const same = needs.length > 0 && needs.every((n) => other.values[n.name] === on.values[n.name]) && otherRecords(model, s, on.values) !== null;
  const another = on.user !== null && other.user !== null && other.user !== on.user && !same && needs.every((n) => !!other.values[n.name]);
  // an app with one demo person: what is only theirs (a profile) does not change with more rows, so their name does
  const person = personThing(model) ?? '';
  const renamed = !another && on.user !== null && model.things[person]?.fields['name'] ? { [person]: [...(on.rows?.[person] ?? []).filter((r) => r['id'] !== on.user), { ...on.rows?.[person]?.find((r) => r['id'] === on.user), id: on.user, name: 'Robin Other' }] } : undefined;
  // a page about one record shows the same however many rows there are: it is opened for another one
  const elsewhere = another ? null : otherRecords(model, s, on.values);
  // the practice data worker adds rows only for people: where nobody signs in, "full" can be the very same rows
  const base = another || elsewhere ? 'typical' : person ? 'full' : 'empty';
  const second = {
    about: another ? 'Another demo person, with other rows.' : elsewhere ? 'The same screen opened for another record.' : base === 'full' ? 'The same screen with many more rows.' : 'The same screen with no rows.',
    base, now: state.now, user: another ? other.user : on.user,
    ...(renamed ? { rows: { ...on.rows, ...renamed } } : {}), route: { name: s.name, values: another ? other.values : elsewhere ?? on.values },
  };
  // a screen opened with values needs its everyday world by this name, for the checks made by code
  const everyday = needsOfScreen(model, s.id).some((n) => n.required) ? [{ path: `tests/${s.id}/states/typical.json`, content: `${JSON.stringify(state, null, 2)}\n` }] : [];
  return [
    ...everyday,
    ...namedStates(model, s, state, on.pick),
    { path: `tests/${s.id}/states/second.json`, content: `${JSON.stringify(second, null, 2)}\n` },
    { path: `tests/${s.id}/screen.spec.ts`, content: file([`/** ${s.id} ${safe(s.title)}: the necessary tests. */`, "import { expect, test } from '../../runtime/testing';", '', tests.join('\n\n')]) },
    { path: `tests/${s.id}/states/ready.json`, content: `${JSON.stringify(state, null, 2)}\n` },
  ];
}

/**
 * A button whose call needs a value the page does not have when it is opened plainly: one of the route that may be left
 * out (the task to change), or one the phone keeps (the key of a link one followed). The typed checks look for a state
 * named after the button, so it gets one that brings these values.
 */
function buttonState(model: AppModel, s: ScreenModel, name: string, ready: Ready, pick: Stage['pick']): { named: string; state: Ready & { shared?: Record<string, Record<string, unknown>> } } | null {
  const needs = needsOfScreen(model, s.id);
  const call = model.calls[s.actions[name]!.call];
  const values: Record<string, unknown> = {};
  const kept: Record<string, Record<string, unknown>> = {};
  for (const [key, f] of sorted(call?.in ?? {})) {
    if (f.of || !f.required) continue;
    const need = needs.find((n) => n.name === key) ?? (pathNames(call!.path).includes(key) ? needs.find((n) => key.endsWith(`_${n.name}`) || n.name.endsWith(`_${key}`)) : undefined);
    if (need?.required) continue; // it is in the state already
    // where the sheet says the value comes from, when that is something the phone keeps: `this_phone.id`
    const [from = '', field = '', more] = (s.actions[name]!.sends[key] ?? '').split('.');
    const held = more === undefined && from !== 'me' && !!model.shared[from]?.fields[field];
    // 'me' comes with the sign-in; what else the phone keeps is the person's own, or what somebody sent them
    const value = need ? demoIdFor(model, pick, key) ?? keptValue(model, ready.user, f.ref)
      // a key that is not in the address is a new one (it keeps a second save apart): never that of a row that is there
      : ownValue(model, ready.user, key) ?? (/_key$/.test(key) && !pathNames(call!.path).includes(key) ? 'demo-key-000001' : keptValue(model, ready.user, f.ref))
        ?? (held && /_id$/.test(key) ? `demo-${key}` : undefined);
    if (value === undefined) continue;
    if (need) values[need.name] = value;
    if (held) kept[from] = { ...kept[from], [field]: value };
    else for (const [holder, record] of sorted(model.shared)) if (holder !== 'me' && record.fields[key]) kept[holder] = { ...kept[holder], [key]: value };
  }
  // what it hands on may come from an answer the test never gets ("the child that is there already"): a demo row then
  for (const key of Object.keys(s.actions[name]!.hands_over)) {
    const id = needs.some((n) => n.name === key && !n.required) && values[key] === undefined ? demoIdFor(model, pick, key) : undefined;
    if (id !== undefined && !Object.values(call?.out ?? {}).length) values[key] = id;
  }
  const named = fullId(s.id, name).slice(s.id.length + 1); // as the typed checks look for it
  if ((!Object.keys(values).length && !Object.keys(kept).length) || named === 'ready' || named === 'second') return null;
  const state = {
    ...ready, about: `What “${name}” needs is there.`, route: { name: ready.route.name, values: { ...ready.route.values, ...values } },
    ...(Object.keys(kept).length ? { shared: kept } : {}),
  };
  return { named, state };
}

/**
 * The way to a mode that only a press brings ("a code was sent"): the button whose own sentence it shows, else one that
 * stays on the page. An error comes from a call that fails. A practice page draws the parts of all modes at once, so what
 * was sent is the proof that the touch did it. Null when no button that sends something can be pressed by a plain test.
 */
function touchTest(model: AppModel, s: ScreenModel, scope: ScreenScope, mode: string, prefilled: boolean, pick: Pick, here: (action: string) => boolean): string[] | null {
  const parts = Object.entries(s.parts).filter(([, p]) => p.modes.includes(mode));
  const ways = ordered(s).filter(here).flatMap((name) => {
    const action = s.actions[name]!;
    const call = model.calls[action.call];
    const typing = call?.writes && touched(model, scope, action, pick) !== undefined ? typeAll(model, s, scope, action, prefilled) : null;
    return call && typing ? [{ name, action, call, typing }] : [];
  });
  const way = ways.find((w) => w.action.says && parts.some(([, p]) => p.says.trim() === w.action.says.trim()))
    ?? ways.find((w) => !away(model, s, w.action.leads_to)) ?? ways[0];
  if (!way) return null;
  const id = fullId(s.id, way.name);
  const target = touched(model, scope, way.action, pick);
  const code = /error|fail|refus|wrong/i.test(mode) ? Object.keys(way.call.errors).sort().find((c) => /^server/.test(c)) ?? Object.keys(way.call.errors).sort()[0] : undefined;
  return [
    ...(code ? [`  await world.fail(${q(way.action.call)}, ${q(code)});`] : []), ...way.typing,
    `  await phone.id(${q(typeof target !== 'string' ? id : `${id}:${target}`)}).click();`, '  await world.idle();',
    `  const sent = await world.calls(${q(way.action.call)});`, '  expect(sent.length).toBe(1);', `  expect(sent[0]!.result).toBe(${q(code ?? 'ok')});`,
    ...parts.map(([name]) => `  await expect(phone.id(${q(fullId(s.id, name))})).toBeVisible();`),
  ];
}

/** Whether the fields of the page start with something: not so when the row it would load is left out ("add", not "change"). */
function startsFilled(model: AppModel, s: ScreenModel, values: Record<string, unknown>): boolean {
  const optional = needsOfScreen(model, s.id).filter((n) => !n.required);
  return !optional.length || optional.some((n) => values[n.name] !== undefined);
}

/** The writing button a plain test can press: of those on the page or on a row that is there, the first one all of whose needed fields it can fill, else the first. */
function mainAction(model: AppModel, s: ScreenModel, scope: ScreenScope, ready: Ready, pick: Stage['pick']): string | undefined {
  const opened = (a: string) => buttonState(model, s, a, ready, pick)?.state.route.values ?? ready.route.values;
  const writes = ordered(s).filter((a) => model.calls[s.actions[a]!.call]?.writes && touched(model, scope, s.actions[a]!, pick, opened(a)) !== undefined);
  return writes.find((a) => typeAll(model, s, scope, s.actions[a]!, startsFilled(model, s, opened(a))) !== null) ?? writes[0];
}

interface Ready { about?: string; base: string; now: string; user: string | null; rows?: Stage['rows']; route: { name: string; values: Record<string, unknown> } }

/** One state for each button that needs one, and one for each mode of the page: the typed checks ask for both by name. */
function namedStates(model: AppModel, s: ScreenModel, ready: Ready, pick: Stage['pick']): PracticeFile[] {
  const states = new Map<string, Ready>();
  for (const action of ordered(s)) {
    const own = buttonState(model, s, action, ready, pick);
    if (own) states.set(own.named, own.state);
  }
  // a practice screen shows its buttons at all times, so the world a seldom one asks for is the plain one
  for (const { key, label, when } of seldomButtons(s)) if (!states.has(key)) states.set(key, { ...ready, about: `“${label}” stands on the screen: ${when}.` });
  // a screen that needs a value cannot be opened on a plain data set: it gets one state for each (TC-10)
  if (needsOfScreen(model, s.id).some((n) => n.required)) {
    for (const base of ['typical', 'empty', 'full', 'broken']) {
      states.set(`data-${base}`, { ...ready, about: `${s.title || s.id} on the ${base} data.`, base, ...(base === 'empty' ? { user: null, rows: undefined } : {}) });
    }
  }
  for (const mode of Object.keys(s.modes).sort()) {
    if (onlyByTouch(model, s.id, mode)) continue; // no state shows it: it has a test that presses (touchTest)
    const base = states.get(mode) ?? ready; // a button and a mode may share a name ("done"): one state serves both
    states.set(mode, { ...base, about: `The page as it is in the mode “${mode}”.`, route: { name: base.route.name, values: { ...base.route.values, stand_in_mode: mode } } });
  }
  return [...states].map(([named, state]) => ({ path: `tests/${s.id}/states/${named}.json`, content: `${JSON.stringify(state, null, 2)}\n` }));
}

interface Shown { word: string; row: boolean; input: boolean; sometimes: boolean }

/** What a person sees on a screen, by ID. `row`: drawn once for each row of a list, and not at all without rows. `sometimes`: only in some states. */
function shownOn(model: AppModel, s: ScreenModel): Map<string, Shown> {
  const scope = new ScreenScope(model, s);
  const inRows = (sources: string[]): boolean => sources.some((x) => scope.listOf(x) !== null);
  return new Map([
    ...Object.entries(s.parts).map(([name, p]): [string, Shown] => [fullId(s.id, name), { word: p.word, row: inRows(p.sources), input: false, sometimes: p.modes.length > 0 || !!p.in_place_of }]),
    ...Object.entries(s.inputs).map(([name, i]): [string, Shown] => [fullId(s.id, name), { word: i.word, row: false, input: true, sometimes: false }]),
    ...Object.entries(s.actions).map(([name, a]): [string, Shown] => [fullId(s.id, name), { word: a.word, row: inRows([...Object.values(a.sends), ...Object.values(a.hands_over)]), input: false, sometimes: false }]),
  ]);
}

/**
 * One test of what this change shows on a screen, which the version before does not: an element that is new, one that is
 * gone, words that are others. A practice build reads no wish, so it looks at the two models. A new screen needs none.
 */
function changeTest(before: AppModel, model: AppModel, s: ScreenModel): string | null {
  const old = before.screens[s.id];
  if (!old) return null;
  const textIn = (m: AppModel, word: string | undefined): string => (word ? m.words[m.app.languages[0] ?? 'en']?.[word]?.text ?? '' : '');
  /** the longest piece without a placeholder: what stands on the page as it is written */
  const plain = (text: string): string => text.split(/\{[^}]*\}/).map((x) => x.trim()).sort((a, b) => b.length - a.length)[0] ?? '';
  const was = shownOn(before, old);
  const is = shownOn(model, s);
  const stays = [...is.values()].map((e) => textIn(model, e.word));
  const seen: string[] = [];
  for (const [id, now] of is) {
    if (now.sometimes) continue; // the ready state of a test would not show it
    const prior = was.get(id);
    if (!prior) {
      if (!now.row) seen.push(`  await expect(phone.id(${q(id)})).toBeAttached();`);
      continue;
    }
    const [from, to] = [textIn(before, prior.word), textIn(model, now.word)];
    const piece = plain(to);
    if (from === to || !piece) continue;
    const alone = !now.row && !now.input;
    if (alone && from.includes(to) && piece === to) seen.push(`  await expect(phone.id(${q(id)})).toHaveText(${q(to)});`);
    else if (!from.includes(piece)) seen.push(`  await expect(phone.id(${q(alone ? id : s.id)})${now.row ? '.first()' : ''}).toContainText(${q(piece)});`);
  }
  for (const [id, prior] of was) {
    const text = textIn(before, prior.word);
    // the ID is gone with the element, so the screen is asked for its words (a test may name only IDs of the sheet)
    if (!prior.sometimes && !is.has(id) && text && plain(text) === text && !stays.some((x) => x.includes(text))) seen.push(`  await expect(phone.id(${q(s.id)})).not.toContainText(${q(text)});`);
  }
  if (!seen.length) return null;
  const on = stage(model, s);
  return [`// ${s.id}`, `test(${q(`${s.id} shows what was asked for`)}, async ({ world }) => {`, `  await world.load('${s.id}/ready');`,
    `  const phone = await world.phone(${on.user === null ? 'null' : q(on.user)});`, `  await phone.open(${q(s.name)}, ${JSON.stringify(on.values)});`, ...seen, '});'].join('\n');
}

/** Touches a button that only opens another page: the one in a row, when what it hands over comes from a list. */
function goesOn(model: AppModel, s: ScreenModel, scope: ScreenScope, name: string, on: { pick: Pick; values: Record<string, unknown> }): string[] {
  const action = s.actions[name]!;
  const list = Object.values(action.hands_over).map((x) => scope.listOf(x)).find(Boolean);
  const row = list ? rowOfPage(model, on.pick, list.thing, null, on.values)?.values['id'] : undefined;
  return [`  await phone.id(${q(`${fullId(s.id, name)}${row === undefined ? '' : `:${String(row)}`}`)}).click();`, '  await phone.idle();', `  expect((await phone.screen()).screen).toBe(${q(action.leads_to)});`];
}

/**
 * The row whose button is touched, or null for a button of the page itself. Undefined when the demo data has no such row:
 * an ID with nothing after its colon is on no page, so a test that presses it only waits for its time limit.
 */
function touched(model: AppModel, scope: ScreenScope, action: ActionRecord, pick: Pick, values: Record<string, unknown> = {}): string | null | undefined {
  const list = [...Object.values(action.sends), ...Object.values(action.hands_over)].map((x) => scope.listOf(x)).find(Boolean);
  if (!list) return null;
  const call = model.calls[action.call]!;
  const thing = senseOf(model, call).thing;
  const not = thing && model.things[thing] ? targetState(model.things[thing]!, action.call, call) : null;
  const row = rowOfPage(model, pick, list.thing, not, values)?.values['id'];
  return row === undefined ? undefined : String(row);
}

/**
 * Types every needed field; null when one of them cannot be typed by a plain test (a date, a choice of rows).
 * `prefilled`: the page shows what is saved, so a field that starts with that needs no typing.
 */
function typeAll(model: AppModel, s: ScreenModel, scope: ScreenScope, action: ActionRecord, prefilled: boolean): string[] | null {
  const lines: string[] = [];
  const call = model.calls[action.call]!;
  for (const [name, input] of sorted(s.inputs)) {
    const id = fullId(s.id, name);
    const short = tail(id);
    const kind = kindOf(model, s, scope, short, input);
    const sends = Object.values(action.sends).includes(`typed.${short}`) || call.in[short];
    if (!sends || (kind.start && prefilled) || kind.field === 'yes_no' || (!input.required && !call.in[short]?.required)) continue;
    if (kind.field === 'choice' && kind.choices[0]) lines.push(`  await phone.id(${q(`${id}:${kind.choices[0]}`)}).click();`);
    else if (['whole_number', 'number', 'money'].includes(kind.field)) lines.push(`  await phone.type(${q(id)}, '1');`);
    // a code that must be the one that was sent: the demo row's, as the state's email is the demo row's
    else if (/digits|code|otp|pin/i.test(short) && keptValue(model, null, call.in[short]?.ref ?? '')) lines.push(`  await phone.type(${q(id)}, ${q(keptValue(model, null, call.in[short]!.ref)!)});`);
    // a sign-in code: in a test the server makes it 123456
    else if (/^(code|digits|otp|pin)$/i.test(short) && !call.in[short]?.ref && Object.keys(call.in).some((n) => /e_?mail|phone(_number)?$/i.test(n))) lines.push(`  await phone.type(${q(id)}, '123456');`);
    else if (['text', 'long_text'].includes(kind.field)) lines.push(`  await phone.type(${q(id)}, ${q(/mail/.test(short) ? 'new@example.com' : 'Something new')});`);
    else return null;
  }
  return lines;
}
