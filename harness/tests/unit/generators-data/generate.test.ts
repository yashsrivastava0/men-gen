/** Design 2.7: the generated data side is the same bytes each time, type-checks, and its demo rows fit its own schemas. */
import { cp, mkdtemp, readFile, rm, symlink, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { afterAll, describe, expect, test } from 'vitest';
import type { AppModel, ModelOp, SharedRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, listFiles, readJson, sha256, signsIn } from '../../../src/core/index.ts';
import { dataOutputs, dataSeeds } from '../../../src/generators/data/index.ts';
import { formulaRules, ruleFunction } from '../../../src/generators/data/formulas.ts';
import { reloadFacts } from '../../../src/generators/data/reload.ts';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import { createGenerators } from '../../../src/generators/index.ts';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { readBook } from '../../../src/intake/index.ts';
import { sampleModel, sampleNames } from '../intake/samples.ts';

const made: string[] = [];
const folder = async () => { const dir = await mkdtemp(join(tmpdir(), 'gen-')); made.push(dir); return dir; };
afterAll(async () => { for (const dir of made) await rm(dir, { recursive: true, force: true }); });

const reference = join(HARNESS_ROOT, 'tests/fixtures/reference-app/model');
async function referenceModel(): Promise<AppModel> {
  const app = await readJson<AppModel>(join(reference, 'app.json'));
  const screens = Object.fromEntries(await Promise.all(readdirSync(join(reference, 'screens')).sort().map(async (name) => [name.replace('.json', ''), await readJson(join(reference, 'screens', name))])));
  return { ...app, screens } as AppModel;
}
const models: [string, () => Promise<AppModel>][] = [
  ['reference app', referenceModel],
  ...sampleNames.map((name): [string, () => Promise<AppModel>] => [name, () => sampleModel(name)]),
];

/** Writes only the data side, with the template's contract and a small stand-in for @server. */
async function writeData(model: AppModel): Promise<string> {
  const dir = await folder();
  for (const [path, data] of [...dataOutputs(model), ...dataSeeds(model)]) { await mkdir(join(dir, path, '..'), { recursive: true }); await writeFile(join(dir, path), data); }
  await mkdir(join(dir, 'runtime'), { recursive: true });
  await cp(join(HARNESS_ROOT, 'template/runtime/contract.ts'), join(dir, 'runtime/contract.ts'));
  await writeFile(join(dir, 'runtime/server.ts'), "export function handle(name: string, run: (c: { fail(code: string): never }) => Promise<unknown>) { return { name, run }; }\n");
  // what the generated app gets from template/tsconfig.json (DOM lib, node types): Metro's require, and structuredClone for the upgrade steps
  await writeFile(join(dir, 'globals.d.ts'), 'declare function require(path: string): unknown;\ndeclare function structuredClone<T>(value: T): T;\n');
  // the libraries of the app the code goes into, not the harness's own
  await symlink(join(HARNESS_ROOT, 'template/node_modules'), join(dir, 'node_modules'));
  return dir;
}

function typeProblems(dir: string, files: string[]): string[] {
  const program = ts.createProgram(files.map((path) => join(dir, path)), {
    strict: true, noUncheckedIndexedAccess: true, noEmit: true, skipLibCheck: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, types: [], lib: ['lib.es2022.d.ts'], paths: { '@server': [join(dir, 'runtime/server.ts')] },
  });
  return ts.getPreEmitDiagnostics(program).map((d) => `${d.file?.fileName.replace(dir, '')}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
}

/** Runs the generated modules as they are: compiled to plain JavaScript in the temp folder. */
async function compiled(dir: string, entry: string): Promise<Record<string, any>> {
  for (const path of await listFiles(join(dir, 'shared'))) {
    if (!path.endsWith('.ts')) continue;
    const text = ts.transpileModule(await readFile(join(dir, 'shared', path), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    const linked = text.replace(/(from ')(\.[^']+)(')/g, (_, a, to, b) => `${a}${existsSync(join(dir, 'shared', path, '..', `${to}.ts`)) ? `${to}.mjs` : `${to}/index.mjs`}${b}`);
    await writeFile(join(dir, 'shared', path.replace(/\.ts$/, '.mjs')), linked);
  }
  return import(/* @vite-ignore */ pathToFileURL(join(dir, 'shared/generated', entry)).href);
}

/** `@day+2` as the store turns it into a real value. */
const real = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(real);
  const found = typeof value === 'string' ? /^@(day|moment)([+-]\d+)(?:T(\d{2}:\d{2}))?$/.exec(value) : null;
  if (!found) return value;
  const day = new Date(Date.UTC(2027, 0, 12) + Number(found[2]) * 86_400_000).toISOString().slice(0, 10);
  return found[1] === 'day' ? day : `${day}T${found[3]}:00Z`;
};

test('only what the model says about loading and signing in becomes a setting', () => {
  const field = (type: string, ref = '', more = {}) => ({ type, book_type: type, required: true, many: false, ref, of: '', means: '', with_error: '', choices: [], ...more });
  const call = (more: object) => ({ method: 'GET', writes: false, sign_in: true, in: {}, out: {}, ...more });
  const model = {
    things: { Person: { fields: {} } },
    calls: {
      getMe: call({ out: { id: field('id', 'Person.id'), name: field('text') } }),
      saveName: call({ method: 'PUT', writes: true }),
      signIn: call({ method: 'POST', writes: true, sign_in: false, out: { user_id: field('id', 'Person.id') } }),
      renew: call({ method: 'POST', writes: true, sign_in: false, in: { refresh_token: field('text') }, out: { user_id: field('id', 'Person.id') } }),
    },
    roles: {}, shared: {}, screens: { S: { actions: { a: { label: 'Save my name', call: 'saveName' }, b: { label: 'Look', call: 'getMe' } } } },
  } as unknown as AppModel;
  const me = { fields: { id: {}, name: {} }, reload_on: ['app_open', 'every', 'call_ok'], reload_after: ['every 5 minutes: me', 'after “Save my name” or “Look”: name', 'after something else: “Sign in”'] } as unknown as SharedRecord;
  expect(reloadFacts(model, me)).toEqual({ filledBy: 'getMe', everyMinutes: 5, reloadAfter: ['saveName'] });
  expect(reloadFacts(model, { ...me, reload_on: ['online'], reload_after: [] })).toEqual({ filledBy: 'getMe' });
  expect(reloadFacts(model, { ...me, reload_on: [] })).toEqual({});
  expect(Object.keys(model.calls).filter((name) => signsIn(model, name))).toEqual(['signIn']);
  // a book may name the person by `member_id` in `me` and in the answer of signing in (seen in a live build)
  const byMember = { ...model, shared: { me: { fields: { member_id: { refers_to: 'Person' } } } }, calls: { signIn: call({ method: 'POST', writes: true, sign_in: false, out: { member_id: field('id', 'Person.id') } }) } } as unknown as AppModel;
  expect(signsIn(byMember, 'signIn')).toBe(true);
});

test('a public form is no sign-in because the thing it makes has an email address', () => {
  const order = { type: 'id', book_type: 'id', required: true, many: false, ref: 'Order.id', of: '', means: '', with_error: '', choices: [] };
  const model = {
    things: { Order: { fields: { id: { name: 'id' }, email: { name: 'email' } } } }, roles: {}, shared: {},
    calls: { createOrder: { method: 'POST', path: '/orders', writes: true, sign_in: false, in: {}, out: { order_id: order } } },
  } as unknown as AppModel;
  expect(signsIn(model, 'createOrder')).toBe(false);
});

describe.each(models)('%s', (name, load) => {
  test('twice gives the same bytes and every generated file and seed type-checks', { timeout: 120_000 }, async () => {
    const model = await load();
    expect([...dataOutputs(structuredClone(model))]).toEqual([...dataOutputs(model)]);
    const dir = await writeData(model);
    const files = (await listFiles(dir)).filter((path) => path.endsWith('.ts'));
    expect(typeProblems(dir, files).slice(0, 15)).toEqual([]);
  });

  test('every demo row fits its schema, a wrong one is refused, and each formula gives its expected value', { timeout: 60_000 }, async () => {
    const model = await load();
    const dir = await writeData(model);
    const { things, inputs, outputs } = await compiled(dir, 'schemas/index.mjs');
    const { demoSets, leftOut } = await compiled(dir, 'demo/index.mjs');
    const wrong: string[] = [];
    let rows = 0;
    for (const set of ['typical', 'full', 'broken']) for (const row of demoSets[set]) {
      rows++;
      const values = Object.fromEntries(Object.entries(row.values).map(([key, value]) => [key, real(value)]));
      const answer = things[row.thing].safeParse(values);
      if (!answer.success) wrong.push(`${set} ${row.thing} ${values.id}: ${answer.error.message}`);
      expect(things[row.thing].safeParse({ ...values, no_such_field: 1 }).success).toBe(false);
      expect(things[row.thing].safeParse({ ...values, id: 7 }).success).toBe(false);
    }
    expect(wrong).toEqual([]);
    expect(demoSets.empty).toEqual([]);
    expect(Object.keys(inputs).sort()).toEqual(Object.keys(model.calls).sort());
    expect(Object.keys(outputs)).toHaveLength(Object.keys(model.calls).length);
    const formulas = await compiled(dir, 'formulas.mjs');
    const rules = formulaRules(model);
    for (const { id, inputs: given, expected } of rules) if (expected !== null) expect(`${id} ${formulas[ruleFunction(id)](given)}`).toBe(`${id} ${expected}`);
    console.log(`${name}: ${dataOutputs(model).size} files, ${dataSeeds(model).size} seeds, ${Object.keys(model.things).length} things, ${Object.keys(model.calls).length} calls, rows ${['typical', 'full', 'broken'].map((set) => demoSets[set].length).join('/')} (${rows}), left out ${leftOut.length}, formulas ${rules.length} of ${Object.values(model.rules).filter((rule) => rule.formula).length}`, leftOut);
  });

  test('strings of the book cannot break out of the code', { timeout: 60_000 }, async () => {
    const model = await load();
    const nasty = '`${process.exit(1)}` \' " */ // \\ \n\r\u2028 😀 </script>';
    for (const thing of Object.values(model.things)) { thing.means = nasty; thing.label = nasty; for (const field of Object.values(thing.fields)) { field.means = nasty; field.limits = nasty; if (field.type === 'choice' && field.name !== 'state') field.choices = [...field.choices, nasty]; } }
    for (const call of Object.values(model.calls)) { call.does = nasty; call.whose = nasty; call.second_call = nasty; for (const field of Object.values(call.out)) field.means = nasty; }
    for (const rule of Object.values(model.rules)) { rule.text = nasty; }
    model.app.name = nasty;
    const dir = await writeData(model);
    const files = (await listFiles(dir)).filter((path) => path.endsWith('.ts'));
    expect(typeProblems(dir, files).slice(0, 10)).toEqual([]);
    expect((await compiled(dir, 'app.mjs')).app.name).toBe(nasty);
  });

  test('each change of what is stored raises the shape by one, and every shape has its step', { timeout: 60_000 }, async () => {
    let model = await load();
    const thing = Object.keys(model.things).sort()[0]!;
    const context = { actor: 'editor', by: 'chg_1', add_only: false, user_change: true } as const;
    const apply = (op: Record<string, unknown>) => {
      const answer = createAppModelStore().apply(model, [{ ...op, why: 'a wish' } as ModelOp], context);
      if (!answer.ok) throw new Error(answer.why);
      model = answer.model;
      return model.shape_version ?? 1;
    };
    expect(apply({ op: 'field.add', thing, field: { name: 'extra_minutes', type: 'whole_number', required: false } })).toBe(2);
    expect(apply({ op: 'field.change', thing, field: 'extra_minutes', set: { type: 'text' } })).toBe(3);
    expect(apply({ op: 'field.change', thing, field: 'extra_minutes', set: { means: 'only words' } })).toBe(3);
    expect(apply({ op: 'field.remove', thing, field: 'extra_minutes' })).toBe(4);
    const dir = await writeData(model);
    expect(await readFile(join(dir, 'shared/generated/tables.ts'), 'utf8')).toContain('export const shapeVersion = 4;');
    expect(typeProblems(dir, (await listFiles(dir)).filter((path) => path.endsWith('.ts'))).slice(0, 10)).toEqual([]);
    const { upgrades } = await compiled(dir, '../upgrades/index.mjs');
    expect(upgrades.map((step: { to: number }) => step.to)).toEqual([2, 3, 4]);
    const optional = Object.values(model.things[thing]!.fields).find((field) => !field.required && !field.many);
    const saved = { [thing]: [{ id: 'a', kept: 1 }] };
    upgrades[0].up(saved);
    expect(saved[thing]![0]).toMatchObject({ id: 'a', kept: 1, ...(optional ? { [optional.name]: null } : {}) });
  });

  test('a required field a wish adds gets its value in the rows people saved before it', { timeout: 60_000 }, async () => {
    const before = await referenceModel();
    const thing = Object.keys(before.things)[0]!;
    const add = (fill: unknown, type = 'whole_number') => createAppModelStore().apply(before, [{ op: 'field.add', why: 'asked', thing, field: { name: 'sugars', type, required: true }, fill }] as ModelOp[], { actor: 'editor', by: 'chg_1', add_only: false, user_change: true });
    const made = add(1);
    if (!made.ok) throw new Error(made.why);
    const dir = await writeData(made.model);
    expect(typeProblems(dir, (await listFiles(dir)).filter((path) => path.endsWith('.ts'))).slice(0, 10)).toEqual([]);
    const { upgrades } = await compiled(dir, '../upgrades/index.mjs');
    const saved = { [thing]: [{ id: 'old' }, { id: 'newer', sugars: 3 }] };
    for (const step of upgrades) step.up(saved);
    expect(saved[thing]).toMatchObject([{ id: 'old', sugars: 1 }, { id: 'newer', sugars: 3 }]);
    expect(add('@day+1', 'date')).toMatchObject({ ok: false, why: expect.stringContaining('a plain value, such as 2027-01-02') });
  });

  test('the file of an asset is copied by its hash, and a changed or missing file is refused', { timeout: 60_000 }, async () => {
    const model = await load();
    const build = await folder();
    const live = join(build, 'live');
    const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 255, 10, 13]);
    await mkdir(join(build, 'inputs/pictures'), { recursive: true });
    await writeFile(join(build, 'inputs/pictures/leaf.PNG'), bytes);
    model.assets.ast_01 = { file: 'pictures/leaf.PNG', kind: 'illustration', title: 'A leaf', source: 'the owner', licence: 'own work', may_ship: 'yes', sha256: sha256(bytes) };
    const generators = createGenerators();
    const manifest = await generators.generate(model, live);
    expect(await readFile(join(live, 'shared/generated/assets/ast_01.png'))).toEqual(bytes);
    expect(manifest.files['shared/generated/assets/ast_01.png']).toBe(sha256(bytes));
    expect(await readFile(join(live, 'shared/generated/assets/index.ts'), 'utf8')).toContain("ast_01: require('./ast_01.png')");
    expect((await generators.verify(model, live)).same).toBe(true);
    // the copy was changed by hand: found, and put right from the inputs
    await writeFile(join(live, 'shared/generated/assets/ast_01.png'), 'other');
    expect((await generators.verify(model, live)).different).toEqual(['shared/generated/assets/ast_01.png']);
    await generators.generate(model, live);
    expect((await generators.verify(model, live)).same).toBe(true);
    // the owner's file was changed after the intake: refused in a fresh folder, and nothing of it is copied
    await writeFile(join(build, 'inputs/pictures/leaf.PNG'), 'changed');
    const other = join(build, 'staging');
    await expect(generators.generate(model, other)).rejects.toMatchObject({ code: 'missing_asset' });
    expect(existsSync(join(other, 'shared/generated/assets/ast_01.png'))).toBe(false);
    delete model.assets.ast_01;
    await generators.generate(model, live);
    expect(existsSync(join(live, 'shared/generated/assets/ast_01.png'))).toBe(false);
  });

  test('generate, seed and verify: only the old manifest is cleaned, seeds stay, a touched file is found', { timeout: 60_000 }, async () => {
    const model = await load();
    const generators = createGenerators();
    const dir = await folder();
    await generators.generate(model, dir);
    await generators.seed(model, dir);
    expect(await generators.verify(model, dir)).toEqual({ same: true, different: [] });
    const [first] = Object.keys(model.calls).sort();
    const stub = `shared/calls/${model.calls[first!]!.area}/${first}.ts`;
    expect(generators.isStub(await readFile(join(dir, stub), 'utf8'))).toBe(true);
    await writeFile(join(dir, stub), '// written by hand\n');
    await writeFile(join(dir, 'shared/generated/stranger.ts'), '// not ours\n');
    const manifest = join(dir, 'shared/generated/manifest.json');
    const old = await readJson<{ files: Record<string, string> }>(manifest);
    await writeFile(join(dir, 'shared/generated/gone.ts'), '');
    await writeFile(manifest, JSON.stringify({ files: { ...old.files, 'shared/generated/gone.ts': 'x', [stub]: 'x' } }));
    await generators.generate(model, dir);
    expect(await generators.seed(model, dir)).toEqual([]);
    expect(existsSync(join(dir, 'shared/generated/gone.ts'))).toBe(false);
    expect(await readFile(join(dir, stub), 'utf8')).toBe('// written by hand\n');
    expect((await generators.verify(model, dir)).different).toEqual(['shared/generated/stranger.ts']);
  });
});

test('a book that names the signed-in person by their role still says which call signs in', () => {
  const field = (type: string, ref = '') => ({ type, book_type: type, required: true, many: false, ref, of: '', means: '', with_error: '', choices: [] });
  const model = {
    roles: { 'ROL-001': { name: 'member' } }, things: { Member: { fields: {} }, Visit: { fields: {} } },
    calls: {
      signIn: { method: 'POST', writes: true, sign_in: false, in: { email: field('text') }, out: { member_id: field('id', 'Member.id'), name: field('text') } },
      requestCode: { method: 'POST', writes: true, sign_in: false, in: { email: field('text') }, out: { sent_to: field('text') } },
    },
    shared: { me: { fields: { member_id: { refers_to: 'Member' }, name: {} } } }, screens: {},
  } as unknown as AppModel;
  expect(Object.keys(model.calls).filter((name) => signsIn(model, name))).toEqual(['signIn']);
});

// the book's converter keys a thing's fields under its answer; Booking.gym_class has the name of the answer beside it
test('a field with the name of another answer does not take that answer’s fields', { timeout: 60_000 }, async () => {
  const read = await readBook(join(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book'), 20_000_000);
  const book = structuredClone(read.book!);
  const call = book.operations.find((o) => o.name === 'listMyBookings')!;
  const answer = (name: string, type: string, many: boolean) => ({ name, type, many, required: true, ref: '', means: 'm', of: '', with_error: '' });
  call.outs = [answer('bookings', 'Booking', true), answer('gym_class', 'GymClass', false)];
  const model = convertBook(book, { bookHash: read.bookHash, answers: { country: null, currency: null }, assets: {} }).model;

  const { outputs } = await compiled(await writeData(model), 'schemas/index.mjs');
  const row = (thing: string) => Object.fromEntries(Object.values(model.things[thing]!.fields).map((f) => [f.name,
    f.type === 'choice' ? f.choices[0] : f.type === 'date' ? '2027-01-12' : f.type === 'moment' ? '2027-01-12T10:00:00Z' : f.type === 'time' ? '10:00' : f.type === 'whole_number' ? 1 : `${f.name}_1`]));
  const sample = { bookings: [row('Booking')], gym_class: row('GymClass') };
  expect(sample.bookings[0]!['gym_class']).toBe('gym_class_1');
  expect(outputs.listMyBookings.parse(sample)).toEqual(sample);
});
