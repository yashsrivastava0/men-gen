/** B3: a check made by code may not stay unrun because nobody wrote its starting data. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { lintTests } from '../../../src/checks/tests-lint.ts';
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
