/** The common small model holds together, and the reference app covers all of it (design 3.4). */
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { AppModel } from '../../../src/contracts/index.ts';
import { createGenerators } from '../../../src/generators/index.ts';
import { assemble, loadReferenceModel } from '../../fixtures/reference-app/assemble.ts';

let model: AppModel;
let folder = '';
let made: Awaited<ReturnType<typeof assemble>>;
beforeAll(async () => {
  model = await loadReferenceModel();
  folder = await mkdtemp(join(tmpdir(), 'reference-unit-'));
  made = await assemble(join(folder, 'app'), createGenerators());
});
afterAll(async () => { if (folder) await rm(folder, { recursive: true, force: true }); });

test('every name in the model points at something that is there', () => {
  const lost: string[] = [];
  const need = (known: object, name: string, from: string) => { if (name && !Object.hasOwn(known, name)) lost.push(`${from} -> ${name}`); };
  for (const [id, screen] of Object.entries(model.screens)) {
    for (const rule of screen.rules) need(model.rules, rule, id);
    for (const role of screen.who) need(model.roles, role, id);
    need(screen.layouts, screen.layout, id);
    for (const part of [...Object.values(screen.parts), ...Object.values(screen.inputs), ...Object.values(screen.actions)]) need(model.words.en ?? {}, part.word, id);
    for (const [name, action] of Object.entries(screen.actions)) {
      need(model.calls, action.call, name);
      need(model.screens, action.leads_to, name);
      for (const call of action.reloads) need(model.calls, call, name);
      for (const shared of action.empties) need(model.shared, shared, name);
    }
  }
  for (const [name, call] of Object.entries(model.calls)) for (const other of [...call.reloads, ...call.who]) need({ ...model.calls, ...model.roles }, other, name);
  for (const row of model.demo.rows) need(model.things, row.thing, 'demo');
  expect(lost).toEqual([]);
});

test('no screen, call, rule or component is left to a stub', () => {
  expect(made.seeded.filter((path) => /^(frontend|shared\/(calls|rules|demo))\//.test(path))).toEqual([]);
});

test('every test line of the model has a test that names it', async () => {
  for (const [id, screen] of Object.entries(model.screens)) {
    const text = await readFile(join(made.target, 'tests', id, 'screen.spec.ts'), 'utf8');
    for (const line of Object.keys(screen.tests)) expect(text, `${line} of ${id}`).toContain(`'${line} `);
  }
});

test('the target must be empty, so an older try cannot help', async () => {
  expect(existsSync(join(made.target, 'node_modules'))).toBe(true);
  await expect(assemble(made.target, createGenerators())).rejects.toThrow('error not_empty');
});
