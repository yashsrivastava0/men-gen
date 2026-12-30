import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { diffShapes, EMPTY_SHAPE, ready, schemaFile, shapeOf } from '../../../src/backend/index.ts';
import { migrate } from '../../../src/backend/migrate.ts';
import { planBackend } from '../../../src/backend/plan.ts';
import { field, modelOf, small, thing } from './model.ts';

const temp = (): Promise<string> => mkdtemp(join(tmpdir(), 'mde-backend-'));

describe('schema from the model', () => {
  it('gives the same bytes whatever the order of the model', async () => {
    const [a, b] = [await temp(), await temp()];
    const model = small();
    const turned = modelOf(Object.fromEntries(Object.entries(model.things).reverse().map(([n, t]) => [n, { ...t, fields: Object.fromEntries(Object.entries(t.fields).reverse()) }])));
    await migrate(model, a);
    await migrate(turned, b);
    for (const file of ['backend/migrations/0001_first.sql', 'backend/generated/schema.ts', 'backend/migrations/shape.json']) {
      expect(await readFile(join(a, file), 'utf8')).toBe(await readFile(join(b, file), 'utf8'));
    }
    expect((await migrate(model, a)).status).toBe('nothing');
  });
  it('quotes words of the database language and shortens names over 63 bytes without a clash', () => {
    const long = 'a_very_long_field_name_that_goes_on_and_on_and_never_seems_to_end_';
    const model = modelOf({ Order: thing({ user: field('text'), select: field('yes_no'), [`${long}one`]: field('text'), [`${long}two`]: field('text') }) });
    const sql = diffShapes(EMPTY_SHAPE, shapeOf(model)).sql.join('\n');
    expect(sql).toContain('CREATE TABLE "Order"');
    expect(sql).toContain('"select" boolean');
    const names = [...sql.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
    expect(names.every((n) => Buffer.byteLength(n) <= 63)).toBe(true);
    expect(new Set(names.filter((n) => n.startsWith('a_very'))).size).toBe(4);
    expect(schemaFile(shapeOf(model))).toContain("'Order': pgTable('Order'");
  });
});

describe('later changes of the model', () => {
  it('adds a table, an optional column, a choice and an index, and nothing else', async () => {
    const app = await temp();
    await migrate(small(), app);
    const next = small();
    next.model_version = 2;
    next.things['Box'] = thing({ label: field('text') });
    next.things['Task']!.fields['minutes'] = field('whole_number');
    next.things['Task']!.fields['state']!.choices.push('late');
    await mkdir(join(app, 'backend/tasks'), { recursive: true });
    await writeFile(join(app, 'backend/tasks/indexes.json'), JSON.stringify([{ thing: 'Task', fields: ['done_at'], why: 'the list of done tasks' }]));
    const result = await migrate(next, app);
    expect(result.migration).toBe('backend/migrations/0002_model_2.sql');
    const sql = await readFile(join(app, result.migration!), 'utf8');
    expect(sql).toContain('CREATE TABLE "Box"');
    expect(sql).toContain('ADD COLUMN "minutes" bigint;');
    expect(sql).toContain("'done', 'late', 'open'");
    expect(sql).toContain('CREATE INDEX "Task__by_done_at"');
    expect(sql).not.toMatch(/DROP (TABLE|COLUMN)/);
  });
  it('keeps the data of a removed field, and lets new rows live without it', () => {
    const next = small();
    delete next.things['Task']!.fields['title'];
    const d = diffShapes(shapeOf(small()), shapeOf(next));
    expect(d.sql.join()).toContain('"title" DROP NOT NULL');
    expect(d.sql.join()).not.toContain('DROP COLUMN');
    expect(d.shape.tables['Task']!.columns['title']!.retired).toBe(true);
  });
  it('drops a column only from a named operation, and with user rows only after a yes', () => {
    const next = small();
    delete next.things['Task']!.fields['price'];
    const go = (o: object) => diffShapes(shapeOf(small()), shapeOf(next), { drops: ['Task.price'], ...o });
    const ops = [{ op: 'field.remove' as const, why: '', thing: 'Task', field: 'price' }];
    expect(go({}).refused).toHaveLength(1);
    expect(go({ ops, userRows: { 'Task.price': 3 } }).asks).toHaveLength(1);
    expect(go({ ops }).asks).toHaveLength(1); // not known is not zero
    expect(go({ ops, userRows: { 'Task.price': 3 }, yes: ['Task.price'] }).sql.join()).toContain('DROP COLUMN "price"');
  });
  it('refuses a change of type that would lose data', () => {
    const next = small();
    next.things['Task']!.fields['title'] = field('whole_number');
    expect(diffShapes(shapeOf(small()), shapeOf(next)).refused).toHaveLength(1);
  });
});

describe('the join', () => {
  it('counts a proof that did not run as a block, never as a pass', () => {
    const all = Object.fromEntries(['migrations', 'contract_memory', 'contract_pg', 'calls_memory', 'calls_pg', 'same_answers', 'journeys_pg', 'data_moved', 'restart_clean', 'restart_killed'].map((p) => [p, 'pass' as const]));
    expect(ready({ evidence: all }).ready).toBe(true);
    expect(ready({ evidence: { ...all, calls_pg: 'did-not-run' } }).blocked).toEqual(['Not tried yet: the same call tests on the database.']);
  });
  it('gives each area its own folder', () => {
    const plan = planBackend(small());
    expect(plan.map((t) => t.lease)).toEqual([['backend/me/'], ['backend/tasks/']]);
  });
});
