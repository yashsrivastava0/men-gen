/**
 * TC-01 to TC-19 (design 7.5): one Playwright file for one screen, from structured fields only. It lies at tests/<SCR>/typed.spec.ts.
 * A check whose starting state is missing skips itself with "did-not-run: …": it is never a pass.
 */
import type { AppModel } from '../../contracts/index.ts';
import { HarnessError } from '../../core/index.ts';
import { fullId } from '../deps.ts';
import { knownIds } from '../house/acting.ts';
import { typedHead } from './head.ts';

const q = (v: unknown): string => JSON.stringify(v);
/** What a person can refuse, by the ability's name in the book -> the permission the runtime asks. Photos need none: the phone's own chooser is used. */
const PERMISSION: Record<string, string> = {
  biometrics: 'biometrics', calendar: 'calendar', camera: 'camera', location: 'location', place: 'location',
  notifications: 'push_remote', push_local: 'push_remote', push_remote: 'push_remote',
};

export function typedSpec(model: AppModel, screenId: string): string {
  const s = model.screens[screenId];
  if (!s) throw new HarnessError('not_found', `There is no screen ${screenId} in the app model.`);
  const modes = Object.keys(s.modes).sort();
  const first = modes[0] ?? 'typical';
  const parts = Object.entries(s.parts).map(([k, p]) => ({ id: fullId(s.id, k), p }));
  const actions = Object.entries(s.actions).map(([k, a]) => ({ id: fullId(s.id, k), key: fullId(s.id, k).slice(s.id.length + 1), a, call: model.calls[a.call] }));
  const out: string[] = [];
  const test = (tc: string, item: string, what: string, states: string[], body: string[], tags: string[] = [], permissions?: Record<string, string>) => out.push(
    `test(${q(`${tc} ${item} ${what}`)}${tags.length ? `, { tag: ${q(tags)} }` : ''}, async ({ world }) => {`,
    `  const phone = await start(world, ${q(states)}${permissions ? `, ${q(permissions)}` : ''});`, ...body.map((l) => `  ${l}`), '});', '');
  const guards = (a: (typeof actions)[number], ...more: string[]) => [...new Set([...(a.call?.writes ? ['@saved-data'] : []), ...(Object.values(a.call?.in ?? {}).some((f) => f.type === 'money') ? ['@money'] : []), ...more])];

  for (const mode of modes.length ? modes : ['typical']) {
    const item = modes.length ? `${s.id}.mode.${mode}` : s.id;
    test('TC-01', item, 'opens without an error', [mode], [`expect((await phone.screen()).screen).toBe(${q(s.id)});`]);
    // a part that may be missing, or stands in place of another, is left to the written tests
    const here = parts.filter(({ p }) => (p.modes.length ? p.modes.includes(mode) : !p.missing && !p.in_place_of)).map((x) => x.id);
    const gone = parts.filter(({ p }) => p.modes.length > 0 && !p.modes.includes(mode)).map((x) => x.id);
    if (here.length + gone.length) test('TC-02', item, 'shows the parts of this mode and not the others', [mode], [`await everyPartDrawn(phone, ${q(here)}, ${q(gone)});`]);
    test('TC-16', item, 'shows no left-over of the code', [mode], ['await noBrokenText(phone);']);
  }
  for (const [k, i] of Object.entries(s.inputs)) {
    const id = fullId(s.id, k);
    if (/^(text|long[_ ]text)$/i.test(i.type)) test('TC-03', id, 'takes what is typed', [id.slice(s.id.length + 1), first], [`await phone.type(${q(id)}, 'Abc');`, `await expect(phone.id(${q(id)}).first()).toHaveValue('Abc');`]);
  }
  if (actions.length) {
    test('TC-04', s.id, 'every button can be reached and is large enough', [first], [
      'const here: string[] = [];', `for (const id of ${q(actions.map((a) => a.id))}) if ((await phone.id(id).count()) > 0) here.push(id);`,
      "expect(here.length, 'no button of the sheet is on the screen').toBeGreaterThan(0);", 'await buttonsReachable(phone, here);', 'await targetsLargeEnough(phone, here);', 'await everyPartNamed(phone, here);']);
  }
  for (const a of actions) {
    const states = [a.key, first];
    if (a.call) {
      const name = a.a.call;
      const sends = Object.keys(a.a.sends).filter((f) => a.call!.in[f]?.required).sort();
      test('TC-05', a.id, `sends ${name} once`, states, [
        `const before = (await world.calls(${q(name)}, phone.user ?? undefined)).length;`, `await phone.id(${q(a.id)}).first().click();`, 'await phone.idle();',
        `const rows = (await world.calls(${q(name)}, phone.user ?? undefined)).slice(before);`, 'expect(rows.length).toBe(1);',
        ...(sends.length ? [`expect(Object.keys(rows[0]!.values)).toEqual(expect.arrayContaining(${q(sends)}));`] : [])], guards(a));
      if (a.call.writes) {
        test('TC-06', a.id, 'two fast taps send one call', states, [`await twoTapsSendOnce(world, phone, ${q(a.id)}, ${q(name)});`], guards(a, '@duplicate'));
        if (a.a.answer_lost) test('TC-08', a.id, 'a lost answer is safe', states, [`await lostAnswerIsSafe(world, phone, ${q(a.id)}, ${q(name)}, ${q(a.call.repeat === 'key' ? a.call.key_field : '')});`], guards(a, '@duplicate'));
        if (a.a.no_internet) test('TC-11', a.id, 'sends nothing without internet', states, [`await noInternetSendsNothing(world, phone, ${q(a.id)}, ${q(name)});`], guards(a));
      }
      for (const [k, f] of Object.entries(a.a.failures)) {
        const code = f.code || k.split('.').pop()!;
        const id = fullId(a.id, k);
        if (!(code in a.call.errors)) continue;
        const target = model.screens[f.leads_to];
        if (!f.says && !target) { out.push(`test.skip(${q(`TC-07 ${id} did-not-run: book gap, no words for ${code}`)}, () => undefined);`, ''); continue; }
        test('TC-07', id, target ? `leads to ${target.id}` : 'shows its words', states, [
          `await world.fail(${q(name)}, ${q(code)}, 1);`, `await phone.id(${q(a.id)}).first().click();`,
          target ? `await expect.poll(async () => (await phone.screen()).screen).toBe(${q(target.id)});` : `await expect(phone.id(${q(id)}).first()).toBeVisible();`],
        guards(a, ...(/not_allowed|signed_out/.test(code) ? ['@permission'] : [])));
      }
    } else if (model.screens[a.a.leads_to]) {
      test('TC-09', `${a.id}->${a.a.leads_to}`, 'opens the right screen', states, [`await phone.id(${q(a.id)}).first().click();`, `await expect.poll(async () => (await phone.screen()).screen).toBe(${q(a.a.leads_to)});`]);
    }
  }
  for (const base of ['typical', 'empty', 'full', 'broken']) test('TC-10', s.id, `stands with ${base} data`, [`data-${base}`, `=${base}`], ['await noBrokenText(phone);', 'await noSidewaysScroll(phone);']);
  const writing = Object.entries(model.calls).filter(([, c]) => c.writes).map(([n]) => n).sort();
  test('TC-12', s.id, 'opening sends no writing call', [first], [`await openingWritesNothing(world, phone, ${q(writing)}, () => phone.open(${q(s.name)}, routeValues(${q([first])})));`], ['@saved-data']);
  if (s.sign_in === 'needed') out.push(
    `test(${q(`TC-13 ${s.id} signed out does not see it`)}, { tag: ["@permission"] }, async ({ world }) => {`, "  await world.load({ base: 'typical', user: null });", '  const phone = await world.phone(null);',
    `  await phone.open(${q(s.name)}, routeValues(${q([first])}));`, `  await expect.poll(async () => (await phone.screen()).screen).not.toBe(${q(s.id)});`, '});', '');
  test('TC-14', s.id, 'other data changes what is shown', [first], [
    `const one = (await phone.id(${q(s.id)}).first().innerText()).trim();`, 'const two = await start(world, ["second"]);', `expect((await two.id(${q(s.id)}).first().innerText()).trim()).not.toBe(one);`]);
  test('TC-15', s.id, 'has nothing to press that the sheet does not name', [first], [
    `const known = new Set<string>(${q([...knownIds(s)].sort())});`,
    `const found = await phone.id(${q(s.id)}).first().locator('[role="button"], button, input, textarea, [role="switch"], [role="checkbox"]').evaluateAll((all) => all.map((el) => el.closest('[data-testid]')?.getAttribute('data-testid') ?? 'no ID'));`,
    "expect(found.map((id) => id.split(':')[0]!).filter((id) => !known.has(id))).toEqual([]);"]);
  test('TC-17', s.id, 'keeps its layout on a small phone and with large text', [first], ['await atSmallAndLargeText(phone, async (p) => { await noSidewaysScroll(p); await nothingCutOff(p); });', 'await enoughContrast(phone);']);
  test('TC-18', s.id, 'keeps its text readable in dark mode', [first], ['await inDarkMode(phone, async (p) => { await enoughContrast(p); });']);
  const refusable = new Set(Object.entries(model.phone).filter(([, p]) => p.screens.includes(s.id)).flatMap(([ability]) => PERMISSION[ability] ?? []));
  for (const permission of [...refusable].sort()) {
    const denied = { [permission]: 'denied' };
    test('TC-19', s.id, `stands when ${permission} is refused`, [first], ['await standsRefused(phone);'], ['@permission'], denied);
    for (const a of actions) {
      test('TC-19', a.id, `answers when ${permission} is refused`, [a.key, first], [
        'test.slow();', `await refusalIsAnswered(phone, ${q(a.id)}, ${q(permission)}, () => start(world, ${q([a.key, first])}, ${q({ [permission]: 'granted' })}));`], ['@permission'], denied);
    }
  }
  const body = out.join('\n');
  return `${typedHead(body, s.id, s.name, s.needs.filter((n) => n.required).map((n) => n.name))}\n${body}`;
}
