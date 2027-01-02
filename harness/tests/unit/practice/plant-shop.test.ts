/** What the golden plant shop has and the sample books had not: lists only called "records", staff, records that point at each other. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkCall } from '../../../src/checks/book/index.ts';
import { openSource } from '../../../src/checks/source.ts';
import { onlyByTouch } from '../../../src/checks/typed/index.ts';
import { practiceAnswers } from '../../../src/compose/practice/index.ts';
import { scopeFor, scopeOf } from '../../../src/compose/practice/sense.ts';
import { demoSets } from '../../../src/generators/data/demo.ts';
import { bookSchema } from '../../../src/intake/book-schema.ts';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { task } from './models.ts';

const BOOK = join(import.meta.dirname, '../../../../docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book/records.json');
const model = convertBook(bookSchema.parse(JSON.parse(readFileSync(BOOK, 'utf8'))), { bookHash: 'x', answers: { country: 'IN', currency: 'INR' }, assets: {} }).model;
const ids = Object.keys(model.screens).sort();

const testsOf = (screen: string) => practiceAnswers(model, task({ role: 'test-writer', kind: 'tests', screen })).files;
const specOf = (screen: string): string => testsOf(screen).find((f) => f.path.endsWith('/screen.spec.ts'))!.content;
const stateOf = (screen: string, name: string) => JSON.parse(testsOf(screen).find((f) => f.path.endsWith(`/states/${name}.json`))!.content);
const pageOf = (screen: string): string => practiceAnswers(model, task({ role: 'screen', kind: 'screen', screen })).files[0]!.content;
const handler = (name: string): string => practiceAnswers(model, task({ role: 'calls', kind: 'calls', area: model.calls[name]!.area })).files.find((f) => f.path.endsWith(`/${name}.ts`))!.content;

describe('the tests', () => {
  it('press the button of a row that is there', () => {
    const rows = new Set(demoSets(model).sets.typical.map((r) => String(r.values['id'])));
    const journeys = practiceAnswers(model, task({ role: 'test-writer', kind: 'journey-tests', area: 'journeys' })).files.map((f) => f.content);
    const pressed = [...ids.map(specOf), ...journeys].flatMap((code) => [...code.matchAll(/phone\.id\('SCR-[\w.]+:([^']*)'\)/g)].map((m) => m[1]!));
    expect(pressed.length).toBeGreaterThan(5);
    expect(pressed.filter((row) => !rows.has(row))).toEqual([]);
  });

  it('press no button of a row that the demo data does not have', () => {
    const none = { ...model, demo: { ...model.demo, rows: model.demo.rows.filter((r) => r.thing !== 'MyPlant' && r.thing !== 'Watering') } };
    const made = practiceAnswers(none, task({ role: 'test-writer', kind: 'tests', screen: 'SCR-008' })).files;
    expect(made.find((f) => f.path.endsWith('/screen.spec.ts'))!.content).not.toContain("SCR-008.water:");
  });

  it('reach a mode by touching where no starting state can show it', () => {
    const modes = Object.keys(model.screens['SCR-002']!.modes);
    expect(modes.every((mode) => onlyByTouch(model, 'SCR-002', mode))).toBe(true);
    const files = testsOf('SCR-002').map((f) => f.path);
    for (const mode of modes) {
      expect(files).not.toContain(`tests/SCR-002/states/${mode}.json`);
      expect(specOf('SCR-002')).toContain(`test('SCR-002.mode.${mode} `);
    }
  });

  it('look a second time at other data, as somebody who may open the page', () => {
    expect(stateOf('SCR-004', 'second').route.values).not.toEqual(stateOf('SCR-004', 'ready').route.values);
    expect(stateOf('SCR-010', 'second')).toMatchObject({ user: 'per-meera', base: 'full' });
    expect(stateOf('SCR-005', 'second').user).toBe('per-rohan');
  });
});

describe('the handlers', () => {
  it('show the staff the rows of everybody, and a customer only the own ones', () => {
    expect(scopeOf(model, 'Order')).not.toBeNull();
    expect(scopeFor(model, 'Order', model.calls['moveOrder']!.who)).toBeNull();
    expect(scopeFor(model, 'Order', model.calls['getOrder']!.who)).toEqual(scopeOf(model, 'Order'));
    expect(handler('listOpenOrders')).toContain("tx.list('Order', {})");
    expect(handler('moveOrder')).not.toContain('row.owner');
    expect(handler('moveOrder')).toContain("if (!row || !mine) return fail('order_not_found');"); // staff, but somebody the app knows
    expect(handler('getOrder')).toContain('row.owner !== mine?.id');
  });

  it('take away what points at a row before the row itself', () => {
    const code = handler('deleteAccount');
    const order = ['OrderLine', 'Order', 'Person'].map((thing) => code.indexOf(`tx.remove('${thing}'`));
    expect(order.every((at) => at > 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const thing of ['CartLine', 'Watering', 'MyPlant']) expect(code).toContain(`tx.remove('${thing}'`);
    expect(code).not.toContain("tx.remove('Plant'");
  });

  it('count and add up the rows of a cart', () => {
    const code = handler('getCart');
    expect(code).not.toMatch(/\b(total|count|line_total): 0\b/);
    expect(code).toContain('sum + (one.quantity ?? 0)');
  });
});

describe('every handler', () => {
  it('passes the checks of a book call', () => {
    for (const area of new Set(Object.values(model.calls).map((c) => c.area))) {
      for (const f of practiceAnswers(model, task({ role: 'calls', kind: 'calls', area })).files) expect(checkCall(model, openSource(f.path, f.content)), f.path).toEqual([]);
    }
  });
});

describe('the pages', () => {
  it('send what the book fixes for a button', () => {
    expect(pageOf('SCR-010')).toContain("to: String('packing')");
    expect(pageOf('SCR-005')).toContain('quantity: Number(0)');
  });

  it('keep the place of a picture that the demo rows do not have', () => {
    expect(pageOf('SCR-004')).toContain(`<Txt testID="SCR-004.picture">{'—'}</Txt>`);
  });
});
