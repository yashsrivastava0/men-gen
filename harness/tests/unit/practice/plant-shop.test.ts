/** The golden plant shop in practice mode: what a whole practice build of it stumbled over. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { checkCall, checkKit, checkScreen } from '../../../src/checks/book/index.ts';
import { openSource } from '../../../src/checks/source.ts';
import { onlyByTouch } from '../../../src/checks/typed/index.ts';
import { handlerOf } from '../../../src/compose/practice/calls.ts';
import { practiceAnswers } from '../../../src/compose/practice/index.ts';
import { bookSchema } from '../../../src/intake/book-schema.ts';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { task, tasksOf } from './models.ts';

const BOOK = join(import.meta.dirname, '../../../../docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book/records.json');
const model = convertBook(bookSchema.parse(JSON.parse(readFileSync(BOOK, 'utf8'))), { bookHash: 'x', answers: { country: 'IN', currency: 'INR' }, assets: {} }).model;

const written = (screen: string): Record<string, string> =>
  Object.fromEntries(practiceAnswers(model, task({ role: 'test-writer', kind: 'tests', screen })).files.map((f) => [f.path.split('/').at(-1)!, f.content]));

it('a button in a row is pressed on a row that is there, also where only the ID says what the row is', () => {
  expect(written('SCR-005')['screen.spec.ts']).toContain("phone.id('SCR-005.more:cl-1')");
  expect(written('SCR-008')['screen.spec.ts']).toMatch(/phone\.id\('SCR-008\.water:my-\w+'\)/);
  for (const id of Object.keys(model.screens)) expect(written(id)['screen.spec.ts'], id).not.toMatch(/phone\.id\('[^']*:'\)/);
});

it('the staff who pack orders see those of every customer, and a customer only the own ones', () => {
  expect(written('SCR-010')['screen.spec.ts']).toMatch(/SCR-010\.start_packing:ord-\d+/);
  const code = (name: string): string => handlerOf(model, name, model.calls[name]!).content;
  expect(code('listOpenOrders')).toContain("tx.list('Order', {})");
  expect(code('moveOrder')).toContain("if (!row || !mine) return fail('order_not_found')");
  expect(code('getOrder')).toContain('row.owner !== mine?.id');
});

it('a button sends the value the book fixes for it, and the cart counts its rows', () => {
  const screen = practiceAnswers(model, task({ role: 'screen', kind: 'screen', screen: 'SCR-010' })).files[0]!.content;
  expect(screen).toMatch(/startPacking\.run\(\{ order_id: item\.order_id \?\? '', to: String\('packing'\)/);
  expect(handlerOf(model, 'getCart', model.calls['getCart']!).content).toMatch(/count: \(await tx\.list\('CartLine', .*\)\)\.rows\.length,/);
});

it('the second look at a page about a plant of the shop opens another plant', () => {
  const at = (file: string): string => (JSON.parse(written('SCR-004')[file]!) as { route: { values: { plant_id: string } } }).route.values.plant_id;
  expect(at('second.json')).not.toBe(at('ready.json'));
});

it('a deleted account takes its rows along, the lowest first: the store refuses a row that points at nothing', () => {
  const { content } = handlerOf(model, 'deleteAccount', model.calls['deleteAccount']!);
  const order = ['Watering', 'MyPlant', 'OrderLine', 'Order', 'Person'].map((thing) => content.indexOf(`tx.remove('${thing}'`));
  expect(order.every((at) => at > 0)).toBe(true);
  expect(order[0]).toBeLessThan(order[1]!);
  expect(order[2]).toBeLessThan(order[3]!);
  expect(Math.max(...order)).toBe(order[4]);
});

it('a picture that no row has is still drawn', () => {
  const screen = practiceAnswers(model, task({ role: 'screen', kind: 'screen', screen: 'SCR-004' })).files.find((f) => f.path.endsWith('Screen.tsx'))!;
  expect(screen.content).toMatch(/testID="SCR-004\.picture">\{String\(\(.*picture\) \?\? ''\) \|\| '—'\}/);
});

it('the check against the book finds nothing in any call, part or screen: a practice build would stop there', () => {
  const files = tasksOf(model).filter((t) => ['calls', 'kit', 'screen'].includes(t.role)).flatMap((t) => practiceAnswers(model, t).files.map((f) => ({ screen: t.screen, view: openSource(f.path, f.content) })));
  const found = files.flatMap(({ screen, view }) => (view.path.startsWith('shared/calls/') ? checkCall(model, view) : screen ? [] : checkKit(model, view)));
  for (const s of Object.values(model.screens)) found.push(...checkScreen(model, s, files.filter((f) => f.screen === s.id && /\.tsx?$/.test(f.view.path)).map((f) => f.view)));
  expect(files.length).toBeGreaterThan(20);
  expect(found.map((p) => `${p.check} ${p.file}: ${p.message}`)).toEqual([]);
});

it('a staff call that writes is told the words of the book, and not to look for a row of its own', () => {
  const code = "import { handle } from '@server';\nexport default handle('moveOrder', async ({ input, tx }) => {\n  await tx.change('Order', input.order_id, {});\n  return { ok: true };\n});\n";
  const said = (text: string): string => checkCall(model, openSource('shared/calls/orders/moveOrder.ts', text)).filter((p) => p.check === 'BK-permission').map((p) => p.message).join('');
  expect(said(code)).toMatch(/whose rows it may touch: "any open order"\. .* check only `me\.role` \(\w[\w ]*\)/);
  expect(said(code)).not.toContain('belongs to the caller');
  expect(said(code.replace('input, tx', 'input, me, tx').replace('  await', "  if (me.role !== 'Staff') return fail('not_allowed');\n  await"))).toBe('');
});

it('a mode no starting state can show has a test that touches, and proves it by what was sent', () => {
  const modes = Object.keys(model.screens['SCR-002']!.modes);
  expect(modes.length).toBe(3);
  const files = written('SCR-002');
  for (const mode of modes) {
    expect(onlyByTouch(model, 'SCR-002', mode)).toBe(true);
    expect(Object.keys(files)).not.toContain(`${mode}.json`);
    const body = files['screen.spec.ts']!.split("test('").find((x) => x.startsWith(`SCR-002.mode.${mode} `));
    expect(body).toContain("world.calls('requestCode')");
    expect(body).toContain(`toBe('${mode === 'error' ? 'server' : 'ok'}')`);
  }
});

it('the second look at the page of the staff is not by a customer, who may not open it', () => {
  expect(JSON.parse(written('SCR-010')['second.json']!)).toMatchObject({ user: 'per-meera', base: 'full' });
  expect(JSON.parse(written('SCR-005')['second.json']!)).toMatchObject({ user: 'per-rohan' });
});

it('no button of a row is pressed where the demo data has no such row', () => {
  const none = { ...model, demo: { ...model.demo, rows: model.demo.rows.filter((r) => r.thing !== 'MyPlant' && r.thing !== 'Watering') } };
  const made = practiceAnswers(none, task({ role: 'test-writer', kind: 'tests', screen: 'SCR-008' })).files;
  expect(made.find((f) => f.path.endsWith('/screen.spec.ts'))!.content).not.toContain('SCR-008.water:');
});
