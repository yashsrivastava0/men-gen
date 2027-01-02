/**
 * TC-01 to TC-19 (design 7.5): one Playwright file for one screen, from structured fields only. It lies at tests/<SCR>/typed.spec.ts.
 * A check whose starting state is missing skips itself with "did-not-run: …": it is never a pass.
 */
import type { AppModel, InputRecord, ScreenModel } from '../../contracts/index.ts';
import { HarnessError, personThing, rangeOf } from '../../core/index.ts';
import { fullId } from '../deps.ts';
import { knownIds } from '../house/acting.ts';
import { typedHead } from './head.ts';

const q = (v: unknown): string => JSON.stringify(v);
/** What a person can refuse, by the ability's name in the book -> the permission the runtime asks. Photos need none: the phone's own chooser is used. */
const PERMISSION: Record<string, string> = {
  biometrics: 'biometrics', calendar: 'calendar', camera: 'camera', location: 'location', place: 'location',
  notifications: 'push_remote', push_local: 'push_remote', push_remote: 'push_remote',
};

/** The demo person of the book's typical rows who has one of the screen's roles, else the first person there. */
function demoUser(model: AppModel, who: string[]): string | null {
  const thing = personThing(model) ?? '';
  const roles = who.map((role) => model.roles[role]?.name.toLowerCase());
  const people = model.demo.rows.filter((row) => row.set === 'typical' && row.thing === thing);
  const found = people.find((row) => Object.values(row.values).some((value) => typeof value === 'string' && roles.includes(value.toLowerCase()))) ?? people[0];
  const id = found?.values['id'];
  return typeof id === 'string' ? id : null;
}

/** The address the book's own people use; a starting state with its own address wins (head.ts). */
function demoAddress(model: AppModel): string {
  const found = model.demo.rows.filter((row) => row.set === 'typical').map((row) => row.values['email']).find((v) => typeof v === 'string' && v !== '');
  return typeof found === 'string' ? found : 'alex@example.com';
}

/** What a check types into an input: the digits its limit asks for, an address, else a word. null: nothing to type (a choice, a switch). */
function sample(i: InputRecord): string | null {
  if (/\bdigits?\b/i.test(i.limits)) return '1234567890'.slice(0, Number(/(\d+)\D{0,12}digits?/i.exec(i.limits)?.[1] ?? 6));
  if (/^email$/i.test(i.type)) return '@email';
  if (/^phone/i.test(i.type)) return '+4915112345678';
  if (/^(number|whole[_ ]number|money)$/i.test(i.type)) {
    const range = rangeOf(i.limits); // the second value there is: the first may already stand in the field
    return String(range && (range.min > 2 || range.max < 2 || range.step > 1) ? range.min + range.step : 2);
  }
  return /^(text|long[_ ]text)$/i.test(i.type) ? 'Abc' : null;
}

/** A source of a row of a list: `listBoxes.boxes.number`. What shows it is drawn once for each row. */
function ofARow(model: AppModel, source: string): boolean {
  const [call = '', list = '', ...field] = source.split('.');
  return field.length > 0 && Object.entries(model.calls[call]?.out ?? {}).some(([name, f]) => f.many && !f.of && name.split('.').at(-1) === list);
}

/** A source that is a list itself (`listClasses.classes`): the screen draws rows of it, the book names no field of them. */
function isAList(model: AppModel, source: string): boolean {
  const [call = '', list = '', more] = source.split('.');
  return more === undefined && Object.entries(model.calls[call]?.out ?? {}).some(([name, f]) => f.many && !f.of && name === list);
}

/** A source a screen shows as soon as it opens: an answer of a read that needs nothing a person has to type first. */
function shownAtOnce(model: AppModel, source: string, given: string[]): boolean {
  const call = model.calls[source.split('.')[0]!];
  return !!call && !call.writes && Object.entries(call.in).every(([name, f]) => !f.required || given.includes(name));
}

/** Only a screen that shows what was saved, as soon as it opens, can show other data: TC-14, which needs the world "second". */
export function showsSaved(model: AppModel, screenId: string): boolean {
  const s = model.screens[screenId]!;
  const given = s.needs.map((n) => n.name);
  return Object.values(s.parts).some((p) => p.sources.some((x) => shownAtOnce(model, x, given)));
}

/**
 * A mode whose own parts only say what a button says once it has saved: "Saved.". Asked of a screen that just opened,
 * it makes the builder draw the word before anything was pressed.
 */
function saidAfterPressing(model: AppModel, s: ScreenModel, mode: string): boolean {
  const said = new Set(Object.values(s.actions).filter((a) => model.calls[a.call]?.writes && a.says.trim()).map((a) => a.says.trim()));
  const own = Object.values(s.parts).filter((p) => p.modes.length === 1 && p.modes[0] === mode);
  return own.length > 0 && own.every((p) => said.has(p.says.trim()));
}

/**
 * A mode no starting state can show: the screen asks the server nothing when it opens and is opened with no values, so
 * it opens the same in every world. What the phone itself brings (no internet, a refused permission) is left out.
 */
export function onlyByTouch(model: AppModel, screenId: string, mode: string): boolean {
  const s = model.screens[screenId]!;
  if (saidAfterPressing(model, s, mode)) return true;
  const pressed = new Set(Object.values(s.actions).map((a) => a.call));
  return Object.keys(s.actions).length > 0 && !s.needs.length && Object.values(s.parts).every((p) => !p.sources.length)
    && s.works_on.every((name) => !model.calls[name] || pressed.has(name))
    && !/internet|offline|online|connect|permission|refused|allowed|signed/i.test(`${mode} ${s.modes[mode]?.when ?? ''}`);
}

// Modes in which the screen has nothing to show yet, or nothing at all: what it reads is not there.
const NOTHING_READ = /^(loading|error|failed|not_found)$/i;
const NOTHING_THERE = /^empty$/i;

export function typedSpec(model: AppModel, screenId: string): string {
  const s = model.screens[screenId];
  if (!s) throw new HarnessError('not_found', `There is no screen ${screenId} in the app model.`);
  // a mode only a press brings ("Saved.") has no world to open: its part is then checked to be absent everywhere else
  const modes = Object.keys(s.modes).sort().filter((m) => !saidAfterPressing(model, s, m));
  // buttons and layout are tried in the everyday world; a screen that cannot be opened by plain data falls back to a mode
  const everyday = ['typical', ...modes.filter((m) => !NOTHING_READ.test(m) && !NOTHING_THERE.test(m)).slice(0, 1)];
  // an ID ending in `:?` also means its repeated items, `SCR-006.done:task-1` (design 7.12)
  const each = (sources: string[]) => (sources.some((x) => ofARow(model, x)) ? ':?' : '');
  const parts = Object.entries(s.parts).map(([k, p]) => ({ id: fullId(s.id, k), at: fullId(s.id, k) + each(p.sources), p }));
  // on a screen that lists such rows, a button that hands the next screen a value the page itself lacks is drawn in each row
  const lists = Object.values(s.parts).some((p) => p.sources.some((x) => isAList(model, x)));
  // lacking: a bare name that is neither a need of this page nor an answer of the button's own call, or a list
  const lacks = (from: string, call: string) => isAList(model, from)
    || (from !== 'fixed' && !from.includes('.') && !s.needs.some((need) => need.name === from) && !model.calls[call]?.out[from]);
  const actions = Object.entries(s.actions).map(([k, a]) => {
    const taken = (model.screens[a.leads_to]?.needs ?? []).flatMap((need) => a.hands_over[need.name] ?? []);
    const rows = each([...Object.values(a.sends), ...Object.values(a.hands_over)]) || (lists && taken.some((from) => lacks(from, a.call)) ? ':?' : '');
    return { id: fullId(s.id, k), at: fullId(s.id, k) + rows, rows, key: fullId(s.id, k).slice(s.id.length + 1), a, call: model.calls[a.call] };
  });
  const out: string[] = [];
  const test = (tc: string, item: string, what: string, states: string[], body: string[], tags: string[] = [], permissions?: Record<string, string>, button?: string) => out.push(
    `test(${q(`${tc} ${item} ${what}`)}${tags.length ? `, { tag: ${q(tags)} }` : ''}, async ({ world }) => {`,
    `  const phone = await ${button ? `startAt(world, ${q(button)}, ` : 'start(world, '}${q(states)}${permissions ? `, ${q(permissions)}` : ''});`, ...body.map((l) => `  ${l}`), '});', '');
  const guards = (a: (typeof actions)[number], ...more: string[]) => [...new Set([...(a.call?.writes ? ['@saved-data'] : []), ...(Object.values(a.call?.in ?? {}).some((f) => f.type === 'money') ? ['@money'] : []), ...more])];

  for (const mode of modes.length ? modes : ['typical']) {
    const item = modes.length ? `${s.id}.mode.${mode}` : s.id;
    test('TC-01', item, 'opens without an error', [mode], [`expect((await phone.screen()).screen).toBe(${q(s.id)});`]);
    // a part that may be missing, or stands in place of another, is left to the written tests
    // while loading or after a failure only the parts that name the mode are certain; an empty screen keeps what reads nothing
    const always = (p: (typeof parts)[number]['p']): boolean => !p.missing && !p.in_place_of && !NOTHING_READ.test(mode) && !(NOTHING_THERE.test(mode) && p.sources.length > 0);
    const here = parts.filter(({ p }) => (p.modes.length ? p.modes.includes(mode) : always(p))).map((x) => x.at);
    const gone = parts.filter(({ p }) => p.modes.length > 0 && !p.modes.includes(mode)).map((x) => x.at);
    // a question or a second step opens by a touch, whatever the data: its world shows the page before it. Nothing is sent on the way there
    const own = parts.find(({ p }) => p.modes.includes(mode) && p.modes.length === 1);
    const touches = NOTHING_READ.test(mode) || NOTHING_THERE.test(mode) ? [] : actions.filter((x) => !x.call && x.a.leads_to === s.id).map((x) => [x.at, []]);
    const opened = own && touches.length ? [`await ready(phone, ${q(own.at)}, [], ${q(touches)});`] : [];
    if (here.length + gone.length) test('TC-02', item, 'shows the parts of this mode and not the others', [mode], [...opened, `await everyPartDrawn(phone, ${q(here)}, ${q(gone)});`]);
    test('TC-16', item, 'shows no left-over of the code', [mode], ['await noBrokenText(phone);']);
  }
  const inputs = new Map(Object.entries(s.inputs).map(([k, i]) => [fullId(s.id, k), i]));
  // A button may be grey until what it sends is typed, or show only after another button of the same screen (a
  // dialog, a second step). Both are read from the sheet: `sends` names the inputs, `leads_to` who stays here.
  // a sign-in code goes with the address it was sent to; in a test the server makes it 123456 (runtime/server/services/codes.ts).
  // A code the book keeps in a record of its own is not the server's: its field points into the book
  const isSentCode = (a: (typeof actions)[number], field: string): boolean =>
    /(^|_)(code|otp|pin|digits)$/i.test(field) && !a.call?.in[field]?.ref && Object.keys(a.call?.in ?? {}).some((n) => /e_?mail|(^|_)phone(_number)?$/i.test(n));
  const fillsOf = (a: (typeof actions)[number]): [string, string][] => Object.entries(a.a.sends).flatMap(([field, from]) => {
    if (!from.startsWith('typed.')) return [];
    const id = fullId(s.id, from.slice('typed.'.length));
    const input = inputs.get(id);
    const typed = input ? (isSentCode(a, field) ? '123456' : sample(input)) : null;
    return typed === null ? [] : [[id, typed] as [string, string]];
  });
  const steps = actions.filter((x) => !x.a.leads_to || x.a.leads_to === s.id).sort((x, y) => Number(!!x.call) - Number(!!y.call));
  const reach = (at: string, fills: [string, string][]): string[] => {
    const before = steps.filter((x) => x.at !== at).map((x) => [x.at, fillsOf(x)]);
    return fills.length || before.length ? [`await ready(phone, ${q(at)}, ${q(fills)}, ${q(before)});`] : [];
  };
  const ready = (a: (typeof actions)[number]): string[] => reach(a.at, fillsOf(a));
  // one field at a time, as a hand does it: a field that shows only after a step is brought there first, and the button
  // that sends it has to stay in reach as well
  if (inputs.size) test('TC-20', s.id, 'keeps its fields and buttons in reach with the keyboard open', everyday, [...inputs.keys()].flatMap((id) => [...reach(id, []), `await inReachWithKeyboard(phone, ${q([id])}, ${q(actions.filter((a) => fillsOf(a).some(([field]) => field === id)).map((a) => a.at))});`]));
  for (const [id, i] of inputs) {
    const typed = /^(text|long[_ ]text)$/i.test(i.type) ? sample(i) : null;
    if (typed !== null) test('TC-03', id, 'takes what is typed', [id.slice(s.id.length + 1), ...everyday], [...reach(id, []), `await phone.type(${q(id)}, ${q(typed)});`, `await expect(phone.id(${q(id)}).first()).toHaveValue(${q(typed)});`]);
  }
  if (actions.length) {
    test('TC-04', s.id, 'every button can be reached and is large enough', everyday, [
      'const here: string[] = [];', `for (const id of ${q(actions.map((a) => a.at))}) if ((await phone.id(id).count()) > 0) here.push(id);`,
      "expect(here.length, 'no button of the sheet is on the screen').toBeGreaterThan(0);", 'await buttonsReachable(phone, here);', 'await targetsLargeEnough(phone, here);', 'await everyPartNamed(phone, here);']);
  }
  for (const a of actions) {
    const states = [a.key, ...everyday];
    // a button may show in one world only (a full class): the checks of it look for the first world that shows it
    const worlds = [...new Set([...states, ...modes.filter((m) => !NOTHING_READ.test(m))])];
    // a button that no world shows is a missing world or a missing button: a bare timeout says neither
    const nowhere = `${a.at.replace(/:\?$/, '')} is not on the screen in any of its starting states (${worlds.join(', ')}).${a.a.stands ? ` The sheet says: ${a.a.stands}.` : ''} If the screen is right to leave it out there, a starting state is missing: request it, kind test_wrong, book_ref ${a.id}, the state tests/${s.id}/states/${a.key}.json.`;
    const brought = [...ready(a), `await expect(phone.id(${q(a.at)}).first(), ${q(nowhere)}).toBeAttached({ timeout: 3_000 });`];
    if (a.call) {
      const name = a.a.call;
      const sends = Object.keys(a.a.sends).filter((f) => a.call!.in[f]?.required).sort();
      test('TC-05', a.id, `sends ${name} once`, worlds, [
        ...brought,
        `const before = (await world.calls(${q(name)}, phone.user ?? undefined)).length;`, `await phone.id(${q(a.at)}).first().click();`, 'await phone.idle();',
        `const rows = (await world.calls(${q(name)}, phone.user ?? undefined)).slice(before);`, 'expect(rows.length).toBe(1);',
        ...(sends.length ? [`expect(Object.keys(rows[0]!.values)).toEqual(expect.arrayContaining(${q(sends)}));`] : [])], guards(a), undefined, a.at);
      if (a.call.writes) {
        test('TC-06', a.id, 'two fast taps send one call', worlds, [...brought, `await twoTapsSendOnce(world, phone, ${q(a.at)}, ${q(name)});`], guards(a, '@duplicate'), undefined, a.at);
        if (a.a.answer_lost) test('TC-08', a.id, 'a lost answer is safe', worlds, [...brought, `await lostAnswerIsSafe(world, phone, ${q(a.at)}, ${q(name)}, ${q(a.call.repeat === 'key' ? a.call.key_field : '')});`], guards(a, '@duplicate'), undefined, a.at);
        const grey = a.a.works_when.findIndex((w) => /connect|internet|online/i.test(w.condition));
        if (a.a.no_internet) test('TC-11', a.id, 'sends nothing without internet', worlds, [...brought, `await noInternetSendsNothing(world, phone, ${q(a.at)}, ${q(name)}${grey < 0 ? '' : `, ${q(`not_${grey + 1}`)}`});`], guards(a), undefined, a.at);
      }
      for (const [k, f] of Object.entries(a.a.failures)) {
        const code = f.code || k.split('.').pop()!;
        const id = fullId(a.id, k);
        if (!(code in a.call.errors)) continue;
        const target = model.screens[f.leads_to];
        if (!f.says && !target) { out.push(`test.skip(${q(`TC-07 ${id} did-not-run: book gap, no words for ${code}`)}, () => undefined);`, ''); continue; }
        // A sentence and another screen: the book's "what next" may be a way on, not a jump, so either one counts.
        // A sentence on a screen that stays must be there.
        const away = target && target.id !== s.id ? target : undefined;
        const words = `phone.id(${q(id + a.rows)})`;
        const there = `(await phone.screen()).screen === ${q(away?.id)}`;
        const proof = !f.says ? `await expect.poll(async () => (await phone.screen()).screen).toBe(${q(target!.id)});`
          : away ? `await expect.poll(async () => ${there} || (await ${words}.count()) > 0, { message: 'its words, or the screen they lead to' }).toBe(true);`
            : `await expect(${words}.first()).toBeVisible();`;
        test('TC-07', id, !f.says ? `leads to ${target!.id}` : away ? `shows its words or leads to ${away.id}` : 'shows its words', worlds, [
          ...brought,
          `await world.fail(${q(name)}, ${q(code)}, 1);`, `await phone.id(${q(a.at)}).first().click();`,
          proof],
        guards(a, ...(/not_allowed|signed_out/.test(code) ? ['@permission'] : [])), undefined, a.at);
      }
    } else if (model.screens[a.a.leads_to]) {
      // a button of a dialog is reached as every other check reaches it: the button that opens the dialog is pressed first
      test('TC-09', `${a.id}->${a.a.leads_to}`, 'opens the right screen', worlds, [...brought, `await phone.id(${q(a.at)}).first().click();`, `await expect.poll(async () => (await phone.screen()).screen).toBe(${q(a.a.leads_to)});`], [], undefined, a.at);
    }
  }
  for (const base of ['typical', 'empty', 'full', 'broken']) test('TC-10', s.id, `stands with ${base} data`, [`data-${base}`, `=${base}`], ['await noBrokenText(phone);', 'await noSidewaysScroll(phone);']);
  const writing = Object.entries(model.calls).filter(([, c]) => c.writes).map(([n]) => n).sort();
  test('TC-12', s.id, 'opening sends no writing call', everyday, [`await openingWritesNothing(world, phone, ${q(writing)}, () => phone.open(${q(s.name)}, routeValues(${q(everyday)})));`], ['@saved-data']);
  if (s.sign_in === 'needed') out.push(
    `test(${q(`TC-13 ${s.id} signed out does not see it`)}, { tag: ["@permission"] }, async ({ world }) => {`, "  await world.load({ base: 'typical', user: null });", '  const phone = await world.phone(null);',
    `  await phone.open(${q(s.name)}, routeValues(${q(everyday)}));`, `  await expect.poll(async () => (await phone.screen()).screen).not.toBe(${q(s.id)});`, '});', '');
  if (showsSaved(model, screenId)) test('TC-14', s.id, 'other data changes what is shown', everyday, [
    `const one = (await phone.id(${q(s.id)}).first().innerText()).trim();`, 'const two = await start(world, ["second"]);',
    // the screen is not the only thing that can be wrong here, so the failure says both
    `expect((await two.id(${q(s.id)}).first().innerText()).trim(), ${q(`The screen shows the same with the other data of tests/${screenId}/states/second.json: either it has values written into its code, or that state changes nothing this screen shows.`)}).not.toBe(one);`]);
  test('TC-15', s.id, 'has nothing to press that the sheet does not name', everyday, [
    `const known = new Set<string>(${q([...knownIds(s)].sort())});`,
    `const found = await phone.id(${q(s.id)}).first().locator('[role="button"], button, input, textarea, [role="switch"], [role="checkbox"]').evaluateAll((all) => all.map((el) => el.closest('[data-testid]')?.getAttribute('data-testid') ?? 'no ID'));`,
    // a ready field brings buttons of its own inside it: a stepper's .less and .more, a way to empty it
    `const inside = ${q(Object.keys(s.inputs).map((k) => `${fullId(s.id, k)}.`).sort())} as string[];`,
    "const foreign = [...new Set(found.map((id) => id.split(':')[0]!).filter((id) => !known.has(id) && !inside.some((field) => id.startsWith(field))))];",
    "expect(foreign, `can be pressed, but no button of the sheet: ${foreign.join(', ')}`).toEqual([]);"]);
  test('TC-17', s.id, 'keeps its layout on a small phone and with large text', everyday, ['await atSmallAndLargeText(phone, async (p) => { await noSidewaysScroll(p); await nothingCutOff(p); });', 'await enoughContrast(phone);']);
  test('TC-18', s.id, 'keeps its text readable in dark mode', everyday, ['await inDarkMode(phone, async (p) => { await enoughContrast(p); });']);
  const refusable = new Set(Object.entries(model.phone).filter(([, p]) => p.screens.includes(s.id)).flatMap(([ability]) => PERMISSION[ability] ?? []));
  for (const permission of [...refusable].sort()) {
    const denied = { [permission]: 'denied' };
    test('TC-19', s.id, `stands when ${permission} is refused`, everyday, ['await standsRefused(phone);'], ['@permission'], denied);
    for (const a of actions) {
      test('TC-19', a.id, `answers when ${permission} is refused`, [a.key, ...everyday], [
        'test.slow();', `await refusalIsAnswered(phone, ${q(a.at)}, ${q(permission)}, () => start(world, ${q([a.key, ...everyday])}, ${q({ [permission]: 'granted' })}));`], ['@permission'], denied);
    }
  }
  const body = out.join('\n');
  return `${typedHead(body, s.id, s.name, s.needs.filter((n) => n.required).map((n) => n.name), s.sign_in === 'needed' ? demoUser(model, s.who) : null, demoAddress(model))}\n${body}`;
}
