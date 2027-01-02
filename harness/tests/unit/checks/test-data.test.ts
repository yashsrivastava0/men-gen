/** B3: a check made by code may not stay unrun because nobody wrote its starting data. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { lintTests } from '../../../src/checks/tests-lint.ts';
import { testsFor } from '../../../src/checks/checklist.ts';
import { showsSaved, typedSpec } from '../../../src/checks/typed/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { referenceModel } from './model.ts';

const base = referenceModel();
const SCREEN = 'SCR-003';
const model: AppModel = { ...base, screens: { ...base.screens, [SCREEN]: { ...base.screens[SCREEN]!, modes: { error: { when: 'it could not be loaded' }, code_sent: { when: 'a code was sent' } } } } };
let dir = '';
const put = (path: string, text: string): void => {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text);
};
const said = async (): Promise<string> => (await lintTests(dir, model, SCREEN, null)).map((p) => p.message).join('\n');
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('the worlds of the checks made by code', () => {
  it('a test writer is not done while a mode has neither its world nor a test that gets there', async () => {
    dir = mkdtempSync(join(tmpdir(), 'lint-'));
    put(`tests/${SCREEN}/screen.spec.ts`, `test('${SCREEN}.title', async () => {});\n`);
    expect(await said()).toContain(`states/error.json`);
    expect(await said()).toContain(`starts its title with ${SCREEN}.mode.code_sent`);
    put(`tests/${SCREEN}/states/error.json`, '{"base":"typical"}');
    put(`tests/${SCREEN}/screen.spec.ts`, `test('${SCREEN}.title', async () => {});\ntest('${SCREEN}.mode.code_sent after the press', async () => {});\n`);
    const left = await said();
    expect(left).not.toContain('the mode "');
    expect(left).not.toContain('The book has no line'); // a mode is a line of the book
  });

  it('names an expect that looks at a promise, which no screen and no call can ever pass', async () => {
    dir = mkdtempSync(join(tmpdir(), 'lint-'));
    put('tests/calls/drinks/drinks.test.ts', "test('OP-1', async () => {\n  expect(world.data('Drink')).toHaveLength(12);\n  expect(await world.data('Drink')).toHaveLength(12);\n  await expect(world.as(null).call('x', {})).resolves.toBeTruthy();\n  await expect(phone.id('a')).toBeVisible();\n  expect(phone.id('a').innerText()).toBe('b');\n});\n");
    const named = (await lintTests(dir, model, null, null)).filter((p) => p.message.includes('a promise')).map((p) => [p.line, p.message.split('write ')[1]]);
    expect(named).toEqual([[2, "expect(await world.data('Drink'))."], [6, "expect(await phone.id('a').innerText())."]]);
  });

  it('knows the helpers a test file makes for itself, which answer later too', async () => {
    dir = mkdtempSync(join(tmpdir(), 'lint-'));
    put('tests/calls/machines/machines.test.ts', [
      "const works = async (user: string) => world.as(user).call('itWorks', {});", "const block = (user: string) => world.as(user).call('block', {});", "const next = () => 'send-1';",
      "test('OP-1', async () => {", "  await expect(works('a')).toMatchObject({ ok: true });", "  expect(block('a')).toMatchObject({ ok: true });",
      "  expect(await works('a')).toMatchObject({ ok: true });", "  await expect(works('a')).resolves.toMatchObject({ ok: true });", "  expect(next()).toBe('send-1');", '});', ''].join('\n'));
    const named = (await lintTests(dir, model, null, null)).filter((p) => p.message.includes('a promise'));
    expect(named.map((p) => p.line)).toEqual([5, 6]);
  });

  it('names an answer written as one bare value', async () => {
    dir = mkdtempSync(join(tmpdir(), 'lint-'));
    put('tests/calls/tasks/tasks.test.ts', [
      "test('OP-01 sets it', async () => {", "  expect(await add('a')).toMatchObject({ ok: true, value: true });", "  expect(await add('a')).toMatchObject({ ok: true, value: { favourite: true } });",
      "  expect(await add('b')).toMatchObject({ ok: false, code: 'not_found' });", '});', ''].join('\n'));
    expect((await lintTests(dir, model, null, null)).filter((p) => p.message.includes('value: { <name>: true }')).map((p) => p.line)).toEqual([2]);
  });

  it('names a search for a new row among all rows, which finds an equal one of the demo data', async () => {
    dir = mkdtempSync(join(tmpdir(), 'lint-'));
    put('tests/SCR-003/screen.spec.ts', [
      "test('SCR-003.t1', async ({ world }) => {", "  const after = (await world.data('Order')) as Array<Record<string, unknown>>;",
      "  const placed = after.find((order) => order.total === 68000);", "  const known = after.find((order) => order.id === 'ord-1');",
      "  const made = (await world.added('Order')).find((order) => order.total === 68000);", '});', ''].join('\n'));
    expect((await lintTests(dir, model, SCREEN, null)).filter((p) => p.message.includes('was there before')).map((p) => p.line)).toEqual([3]);
  });

  it('a screen that shows saved data needs the other world too', async () => {
    dir = mkdtempSync(join(tmpdir(), 'lint-'));
    const id = Object.keys(model.screens).find((s) => showsSaved(model, s))!;
    put(`tests/${id}/screen.spec.ts`, `test('${id}.title', async () => {});\n`);
    const lint = async (): Promise<string> => (await lintTests(dir, model, id, null)).map((p) => p.message).join('\n');
    expect(await lint()).toContain(`Write tests/${id}/states/second.json`);
    expect(typedSpec(model, id)).toContain('"TC-14 ');
    expect(typedSpec(model, id)).toContain(`tests/${id}/states/second.json`); // a failure says which data to look at
    put(`tests/${id}/states/second.json`, '{"base":"full"}');
    expect(await lint()).not.toContain('second.json');
  });

  it('a screen opened with values is tried on every data set, with the values of its everyday world', () => {
    const id = Object.values(model.screens).find((s) => s.needs.some((n) => n.required))!.id;
    const text = typedSpec(model, id);
    // the written function, run as the check runs it
    const source = /function stateOf[\s\S]*?\n\}/.exec(text)![0].replace(/\(names: string\[\]\): StartingState \| null/, '(names)').replace(/ as StartingState\['base'\]/, '');
    const everyday = { base: 'typical', user: 'u', route: { name: 'x', values: { a_id: 'a1' } } };
    const stateOf = new Function('NEEDS', 'USER', 'fileOf', 'existsSync', 'read', `${source}; return stateOf;`)(['a_id'], 'demo', (n: string) => n, (f: string) => f === 'typical', () => everyday) as (names: string[]) => unknown;
    expect(stateOf(['data-full', '=full'])).toEqual({ base: 'full', user: 'demo', route: everyday.route });
    expect(stateOf(['data-empty', '=empty'])).toEqual({ base: 'empty', user: null, route: everyday.route });
    expect(stateOf(['data-typical', '=typical'])).toEqual(everyday);
    expect(stateOf(['full'])).toBeNull();
  });
});

describe('a screen that asks the server nothing when it opens', () => {
  const sheet = base.screens[SCREEN]!;
  const [name, action] = Object.entries(sheet.actions).find(([, a]) => a.call)!;
  const quiet: AppModel = { ...base, screens: { ...base.screens, [SCREEN]: {
    ...sheet, needs: [], tests: {}, works_on: [action.call], actions: { [name]: action },
    parts: Object.fromEntries(Object.entries(sheet.parts).map(([k, p]) => [k, { ...p, sources: [], rules: [] }])),
    modes: { loading: { when: 'while it is sent' }, offline: { when: 'there is no internet' } },
  } } };
  const lint = async (m = quiet): Promise<string> => (await lintTests(dir, m, SCREEN, null)).map((p) => p.message).join('\n');

  it('its modes are reached by touch: the writer is asked for tests, not for worlds that would show nothing', async () => {
    const asked = testsFor(quiet, SCREEN);
    expect(asked.tests.map((t) => t.id)).toContain(`${SCREEN}.mode.loading`);
    expect(asked.worlds.map((w) => w.name)).toEqual(['typical', 'offline']); // its tests by touch start in the everyday world
    expect(testsFor(model, SCREEN).worlds.map((w) => w.name)).toContain('error'); // one that reads keeps its worlds
    dir = mkdtempSync(join(tmpdir(), 'lint-'));
    put(`tests/${SCREEN}/screen.spec.ts`, `test('${SCREEN}.title', async () => {});\n`);
    expect(await lint()).toContain('only a touch brings it');
    put(`tests/${SCREEN}/states/loading.json`, '{"base":"typical"}');
    expect(await lint()).toContain('No starting state can show the mode "loading"');
    put(`tests/${SCREEN}/states/loading.json`, '{"base":"typical","shared":{}}');
    expect(await lint()).not.toContain('mode "loading"');
  });

  it('a test that waits for a slow answer must let it come before the app gives up', async () => {
    dir = mkdtempSync(join(tmpdir(), 'lint-'));
    const limit = quiet.calls[action.call]!.time_limit_ms;
    const spec = (rest: string): void => put(`tests/${SCREEN}/screen.spec.ts`, `test('${SCREEN}.mode.loading', async ({ world }) => { await world.load('slow'); ${rest} });\n`);
    const slow = (ms: number): void => put(`tests/${SCREEN}/states/slow.json`, JSON.stringify({ base: 'typical', delay: [{ call: action.call, ms }] }));
    slow(limit + 1);
    spec('await world.clock.advance(60000);');
    expect(await lint()).toContain(`the app gives up after ${limit} ms`);
    slow(limit / 2);
    expect(await lint()).not.toContain('gives up');
    slow(limit + 1);
    spec(''); // only the loading part is looked at: any delay will do
    expect(await lint()).not.toContain('gives up');
  });
});

describe('a button that is there from the start and grey until a later field is typed', () => {
  const text = typedSpec(base, SCREEN);
  const source = /async function fill[\s\S]*?\n\}\nasync function pressable[\s\S]*?\n\}\nasync function ready[\s\S]*?\n\}/.exec(text)![0]
    .replace(/\(phone: Phone, at: string, fills: Fill\[\], steps: \[string, Fill\[\]\]\[\]\): Promise<void>/, '(phone, at, fills, steps)')
    .replace(/\(phone: Phone, at: string, fills: Fill\[\]\): Promise<boolean>/, '(phone, at, fills)').replace(/\(phone: Phone, fills: Fill\[\]\): Promise<void>/, '(phone, fills)');
  const ready = new Function('address', `${source}; return ready;`)('a@b.c') as (phone: unknown, at: string, fills: unknown, steps: unknown) => Promise<void>;
  /** email and send; the code field is there from the start, or once the code is sent; come_in is always there */
  const phoneOf = (codeAtOnce: boolean) => {
    const typed: Record<string, string> = {};
    const pressed: string[] = [];
    const there = (id: string): boolean => id !== 'code' || codeAtOnce || pressed.includes('send');
    const on = (id: string): boolean => (id === 'send' ? !!typed.email : !!typed.code && !!typed.email);
    const id = (name: string) => {
      const one = { count: async () => Number(there(name)), isEnabled: async () => on(name), click: async () => { pressed.push(name); }, first: () => one };
      return one;
    };
    return { typed, pressed, on, phone: { id, type: async (name: string, to: string) => { typed[name] = to; }, idle: async () => {} } };
  };
  it('the step that brings the field is pressed first, and no step when the field is there', async () => {
    for (const atOnce of [false, true]) {
      const p = phoneOf(atOnce);
      await ready(p.phone, 'come_in', [['email', '@email'], ['code', '123456']], [['send', [['email', '@email']]]]);
      expect([p.on('come_in'), p.pressed]).toEqual([true, atOnce ? [] : ['send']]);
    }
  });
});
