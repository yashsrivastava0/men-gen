/**
 * The "full" data set is very full (design 2.7, TC-10; START-HERE item 7b): long lists, as long as the book says they get,
 * and long names, made from the book's own rows by code. The same book gives the same rows.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AppModel } from '../../../src/contracts/index.ts';
import { buildPaths, HARNESS_ROOT } from '../../../src/core/index.ts';
import { demoSets } from '../../../src/generators/data/demo.ts';
import { runIntake } from '../../../src/intake/index.ts';
import { config, machine } from '../intake/fakes.ts';

const OUT = resolve(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-25');
let temp = '';
let box: AppModel;
let bread: AppModel;
beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), 'demo-full-'));
  const load = async (run: string, name: string) => (await runIntake({
    bookDir: join(OUT, run, 'book'), paths: buildPaths(temp, name), config, answers: { country: null, currency: null }, allowUnverifiedHash: true,
  }, machine)).model!;
  box = await load('run_01MAPJBN8DD3ME1P9J6J4DM8ZH', 'box');
  bread = await load('run_01MAPJ73DC7FVQ8MSTWVDV9C6Y', 'bread');
}, 60_000);
afterAll(() => rm(temp, { recursive: true, force: true }));

type Row = { thing: string; values: Record<string, any> };
const of = (rows: Row[], thing: string) => rows.filter((row) => row.thing === thing).map((row) => row.values);
const distinct = (list: unknown[]) => new Set(list).size;

describe('the full data set', () => {
  it('holds as many rows as the book says a list gets', () => {
    const { full } = demoSets(box).sets;
    expect(of(full, 'Box')).toHaveLength(100); // "30 to 100 for a family"
    expect(of(full, 'Task')).toHaveLength(80); // "40 to 80 for a family"
    const morning = demoSets(bread).sets.full;
    expect(of(morning, 'Order')).toHaveLength(80); // "about 20 to 80 for one morning"
    expect(of(morning, 'Bread')).toHaveLength(30); // "about 10 to 30 breads"
    expect(of(morning, 'Person')).toHaveLength(100); // "about 100 to 500 people", at most 100
  });

  it('keeps the book rows, and leaves few things few', () => {
    const made = demoSets(box).sets;
    for (const row of made.typical) expect(made.full, String(row.values.id)).toContainEqual(row);
    expect(of(made.full, 'Parent')).toHaveLength(of(made.typical, 'Parent').length + 1); // "two for each move"
    expect(of(made.full, 'Move').length).toBeLessThanOrEqual(of(made.typical, 'Move').length + 1); // "one for each family"
    expect(made.typical.length).toBeLessThan(40); // only the full set grows
    const morning = demoSets(bread).sets.full;
    expect(of(morning, 'BakeryDetails')).toHaveLength(1);
    expect(of(morning, 'ClosedPeriod').length).toBeLessThanOrEqual(4); // counted over a year, not on one screen
  });

  it('has long names often enough to break a tight layout', () => {
    const boxes = of(demoSets(box).sets.full, 'Box');
    const longest = Math.max(...boxes.map((b) => String(b.contents ?? '').length));
    expect(boxes.filter((b) => String(b.contents ?? '').length === longest).length).toBeGreaterThanOrEqual(10);
    expect(longest).toBeLessThanOrEqual(100); // "longest 100 letters"
  });

  it('stays a world a store can take: its own numbers and keys, references that live, lengths kept', () => {
    for (const model of [box, bread]) {
      const { sets, left } = demoSets(model);
      const ids = new Set(sets.full.map((row) => `${row.thing}/${row.values.id}`));
      expect(distinct(sets.full.map((row) => `${row.thing}/${row.values.id}`))).toBe(sets.full.length);
      for (const row of sets.full) for (const [name, field] of Object.entries(model.things[row.thing]!.fields)) {
        const value = row.values[name];
        if (!model.things[field.refers_to] || name === 'id' || value === null) continue;
        for (const one of field.many ? (value as unknown[]) : [value]) expect(ids.has(`${field.refers_to}/${one}`), `${row.thing} ${row.values.id} ${name}`).toBe(true);
      }
      const book = new Set(model.demo.rows.map((row) => String(row.values.id)));
      for (const line of left) expect(book.has(line.split(/[ :]+/)[1]!), `no made row is one a store refuses: ${line}`).toBe(true);
    }
    const boxes = of(demoSets(box).sets.full, 'Box');
    expect(distinct(boxes.map((b) => b.number))).toBe(boxes.length);
    expect(distinct(boxes.map((b) => b.save_key))).toBe(boxes.length);
    for (const b of boxes) expect(String(b.save_key).length).toBe(36); // "longest 36 characters"
  });

  it('gives every new order its own rows and its own customer, and only one person owns the shop', () => {
    const { full } = demoSets(bread).sets;
    const orders = of(full, 'Order');
    const lines = of(full, 'OrderLine');
    const book = new Set(bread.demo.rows.map((row) => String(row.values.id)));
    const made = orders.filter((o) => !book.has(o.id));
    expect(made.length).toBeGreaterThan(70);
    for (const order of made) {
      expect(order.breads.length).toBeGreaterThan(0);
      for (const id of order.breads) expect(lines.find((line) => line.id === id)?.order, order.id).toBe(order.id);
    }
    expect(distinct(made.map((o) => o.customer))).toBeGreaterThanOrEqual(70);
    const people = of(full, 'Person');
    expect(people.filter((p) => p.role === 'owner')).toHaveLength(1);
    expect(distinct(people.map((p) => p.phone_number).filter(Boolean))).toBe(people.filter((p) => p.phone_number).length);
    const names = new Map(of(full, 'Bread').map((b) => [b.id, b.name]));
    for (const morning of of(full, 'MorningBread').filter((m) => !book.has(m.id))) expect(names.has(morning.bread)).toBe(true);
    expect(distinct(of(full, 'MorningBread').map((m) => m.bread))).toBeGreaterThanOrEqual(20); // one record for each bread and morning
    for (const notice of of(full, 'Notice').filter((n) => !book.has(n.id))) expect(notice.customer).toBe(orders.find((o) => o.id === notice.order)!.customer);
  });

  it('is the same every time', () => {
    expect(demoSets(bread)).toEqual(demoSets(structuredClone(bread)));
  });
});
