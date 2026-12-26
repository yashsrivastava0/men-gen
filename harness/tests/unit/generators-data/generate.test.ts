/** Design 2.7: the generated data side is the same bytes each time, type-checks, and its demo rows fit its own schemas. */
import { cp, mkdtemp, readFile, rm, symlink, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { afterAll, describe, expect, test } from 'vitest';
import type { AppModel } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, listFiles, readJson } from '../../../src/core/index.ts';
import { dataOutputs, dataSeeds } from '../../../src/generators/data/index.ts';
import { formulaRules, ruleFunction } from '../../../src/generators/data/formulas.ts';
import { createGenerators } from '../../../src/generators/index.ts';

const made: string[] = [];
const folder = async () => { const dir = await mkdtemp(join(tmpdir(), 'gen-')); made.push(dir); return dir; };
afterAll(async () => { for (const dir of made) await rm(dir, { recursive: true, force: true }); });

const reference = join(HARNESS_ROOT, 'tests/fixtures/reference-app/model');
async function referenceModel(): Promise<AppModel> {
  const app = await readJson<AppModel>(join(reference, 'app.json'));
  const screens = Object.fromEntries(await Promise.all(readdirSync(join(reference, 'screens')).sort().map(async (name) => [name.replace('.json', ''), await readJson(join(reference, 'screens', name))])));
  return { ...app, screens } as AppModel;
}
const samples = (process.env.MDE_SAMPLE_MODELS ?? '').split(',').filter((path) => path && existsSync(path));
const models: [string, () => Promise<AppModel>][] = [
  ...(existsSync(join(reference, 'app.json')) ? [['reference app', referenceModel] as [string, () => Promise<AppModel>]] : []),
  ...samples.map((path) => [path.split('/').pop()!, () => readJson<AppModel>(path)] as [string, () => Promise<AppModel>]),
];

/** Writes only the data side, with the template's contract and a small stand-in for @server. */
async function writeData(model: AppModel): Promise<string> {
  const dir = await folder();
  for (const [path, data] of [...dataOutputs(model), ...dataSeeds(model)]) { await mkdir(join(dir, path, '..'), { recursive: true }); await writeFile(join(dir, path), data); }
  await mkdir(join(dir, 'runtime'), { recursive: true });
  await cp(join(HARNESS_ROOT, 'template/runtime/contract.ts'), join(dir, 'runtime/contract.ts'));
  await writeFile(join(dir, 'runtime/server.ts'), "export function handle(name: string, run: (c: { fail(code: string): never }) => Promise<unknown>) { return { name, run }; }\n");
  await writeFile(join(dir, 'globals.d.ts'), 'declare const test: { (name: string, fn: () => unknown): void; skip(name: string, fn: () => unknown): void };\ndeclare function expect(value: unknown): { toBe(value: unknown): void };\ndeclare function require(path: string): unknown;\n');
  await symlink(join(HARNESS_ROOT, 'node_modules'), join(dir, 'node_modules'));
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

  test('a field a change added raises the shape by one and gets its upgrade step', { timeout: 60_000 }, async () => {
    const model = await load();
    const [thing] = Object.keys(model.things).sort();
    model.things[thing!]!.fields.minutes = { ...Object.values(model.things[thing!]!.fields)[0]!, name: 'minutes', type: 'whole_number', required: false, many: false, refers_to: '', by: 'chg_1' };
    const dir = await writeData(model);
    expect(await readFile(join(dir, 'shared/generated/tables.ts'), 'utf8')).toContain('export const shapeVersion = 2;');
    expect(typeProblems(dir, (await listFiles(dir)).filter((path) => path.endsWith('.ts'))).slice(0, 10)).toEqual([]);
    const { upgrades } = await compiled(dir, '../upgrades/index.mjs');
    const saved = { [thing!]: [{ id: 'a' }, { id: 'b', minutes: 3 }] };
    upgrades[0].up(saved);
    expect(upgrades[0].to).toBe(2);
    expect(saved[thing!]).toEqual([{ id: 'a', minutes: null }, { id: 'b', minutes: 3 }]);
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
