/** A test writer may not leave out a money, permission, no-call-button or rule-value line (design 7.6): `done` and the gate refuse. */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { neededTests, testsFor } from '../../../src/checks/checklist.ts';
import { typedSpec } from '../../../src/checks/typed/index.ts';
import { createChecks } from '../../../src/checks/index.ts';
import type { AppModel, CheckService, Generators, HarnessConfig, Problem, Processes, StateStore, TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths, systemClock } from '../../../src/core/index.ts';
import { createGate } from '../../../src/gate/index.ts';
import { world } from '../gate/world.ts';
import { referenceModel } from './model.ts';

vi.setConfig({ testTimeout: 90_000 }); // the gate uses real git

const model = referenceModel();
let dir: string; let checks: CheckService;
const put = (path: string, text: string) => { const p = join(dir, path); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
const spec = (screen: string, ...titles: string[]) => put(`tests/${screen}/screen.spec.ts`, titles.map((t) => `test('${t} holds', async () => {});`).join('\n'));
const make = (at: string): CheckService => createChecks({
  paths: { ...buildPaths(at, 'app'), template: join(at, 'template') }, clock: systemClock, processes: {} as Processes,
  config: { settings: { tests: { per_screen_max: null }, repairs: { per_group: 5 } } } as unknown as HarnessConfig,
  state: { requests: () => [], hasBuild: () => false } as unknown as StateStore,
  generators: { isGenerated: () => false, isStub: () => false } as unknown as Generators,
});
const missing = (problems: Problem[]): string[] => problems.filter((p) => p.message.startsWith('No test names')).map((p) => p.symbol!).sort();
const lint = async (screen: string, m: AppModel = model) => missing(await checks.lintTests(dir, m, screen));

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'needed-'));
  mkdirSync(join(dir, 'template'));
  writeFileSync(join(dir, 'template/tsconfig.json'), '{"include":["**/*.ts"]}');
  checks = make(dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('necessary tests (design 7.6)', () => {
  it('names every money, permission and rule-value line the spec files leave out', async () => {
    spec('SCR-003', 'T-007', 'T-008');
    // T-006: a value the rule works out; T-010: permission; RUL-002: a value on screen no line covers. T-009 (saved data only) may be chosen freely
    expect(await lint('SCR-003')).toEqual(['RUL-002', 'T-006', 'T-010']);
  });
  it('accepts them named in a title or in the comment above a test', async () => {
    put('tests/SCR-003/screen.spec.ts', "// T-006, RUL-002\ntest('borrows', async () => {});\ntest('T-010 keeper only', async () => {});\n");
    expect(await lint('SCR-003')).toEqual([]);
  });
  it('asks for a test of a button that calls no server', async () => {
    spec('SCR-002', 'T-003');
    expect(await lint('SCR-002')).toEqual(['SCR-002.open']);
    spec('SCR-002', 'SCR-002.open');
    expect(await lint('SCR-002')).toEqual([]);
  });
  it('asks for the everyday world every test loads, and says how a row is named', async () => {
    const list = structuredClone(model);
    list.screens['SCR-002']!.actions['SCR-002.open']!.stands = 'each row of the list';
    expect(testsFor(list, 'SCR-002')).toMatchObject({ worlds: expect.arrayContaining([expect.objectContaining({ name: 'typical' })]), rows: ['SCR-002.open'] });
    put('tests/SCR-002/screen.spec.ts', "test('SCR-002.open opens', async ({ phone }) => { await phone.id('SCR-002.row:tool-1').click(); });\n");
    expect((await checks.lintTests(dir, list, 'SCR-002')).map((p) => p.message)).toContain('"SCR-002.row:tool-1" is not an ID of a sheet. A row is named by what is pressed in it: SCR-002.open:<id of the item>.');
    // the same slip with the ID put in, as the journeys of an app are written
    put('tests/SCR-002/screen.spec.ts', ["test('SCR-002.open opens', async ({ phone }) => {", '  await phone.id(`SCR-002.row:${tool.id}`).click();', "  await phone.id('SCR-002.line:' + tool.id).click();", '  await phone.id(`SCR-002.open:${tool.id}`).click();', '  await phone.id(`${row}`).click();', '});', ''].join('\n'));
    const named = (await checks.lintTests(dir, list, 'SCR-002')).filter((p) => p.message.includes('not an ID of a sheet'));
    expect(named.map((p) => [p.line, p.symbol])).toEqual([[2, 'SCR-002.row:'], [3, 'SCR-002.line:']]);
  });
  it('asks for the world of a button that stands there only while the saved data is so', async () => {
    const seldom = structuredClone(model);
    const borrow = Object.entries(seldom.screens['SCR-003']!.actions).find(([, a]) => a.call)!;
    Object.assign(borrow[1], { label: 'Borrow', stands: 'the main button, only while the tool is free', works_when: [{ condition: 'the tool is free', says_otherwise: '' }] });
    const key = borrow[0].split('.').slice(1).join('.');
    expect(testsFor(seldom, 'SCR-003').worlds).toContainEqual({ name: key, why: '"Borrow" stands on the screen: the tool is free' });
    spec('SCR-003', 'T-007');
    const asks = async () => (await checks.lintTests(dir, seldom, 'SCR-003')).filter((p) => p.message.includes(`states/${key}.json`)).length;
    expect(await asks()).toBe(1);
    put(`tests/SCR-003/states/${key}.json`, '{"about": "a free tool", "base": "typical"}');
    expect(await asks()).toBe(0);
    // and a check that finds the button nowhere says whose turn it is
    expect(typedSpec(seldom, 'SCR-003')).toContain(`kind test_wrong, book_ref ${borrow[0]}`);
  });
  it('asks for nothing of a line the book replaced', async () => {
    const changed = structuredClone(model);
    changed.screens['SCR-003']!.tests['T-010']!.replaced_by = 'T-099';
    spec('SCR-003', 'T-006', 'RUL-002');
    expect(await lint('SCR-003', changed)).toEqual([]);
  });
  it('`check`, which `done` runs, fails a test writer that left one out', async () => {
    spec('SCR-003', 'T-007');
    const task = { id: 'tsk_1', role: 'test-writer', screen: 'SCR-003', screens: [], change: null, lease: ['tests/SCR-003/'], files: [{ path: 'tests/SCR-003/screen.spec.ts', action: 'write', sha256: null }] } as unknown as TaskRecord;
    const report = await checks.check({ appDir: dir, task, model });
    const book = report.steps.find((s) => s.name === 'book')!;
    expect([book.verdict, missing(book.problems)]).toEqual(['fail', ['RUL-002', 'T-006', 'T-010']]);
  });
});

describe('the tests of somebody else', () => {
  it('are not named to the writer of a journey', async () => {
    put('tests/journeys/J-1/walk.spec.ts', "test('J-1 walks', async () => { await sleep(5); });\n");
    put('tests/SCR-003/screen.spec.ts', "test('T-006 RUL-002 T-010 x', async () => { await sleep(5); });\n");
    const task = { id: 'tsk_1', role: 'test-writer', screen: null, screens: ['SCR-003'], area: 'journeys/J-1', change: null, lease: ['tests/journeys/J-1/'], files: [{ path: 'tests/journeys/J-1/walk.spec.ts', action: 'write', sha256: null }] } as unknown as TaskRecord;
    const book = (await checks.check({ appDir: dir, task, model })).steps.find((s) => s.name === 'book')!;
    expect(book.problems.filter((p) => p.message.includes('waits a fixed time')).map((p) => p.file)).toEqual(['tests/journeys/J-1/walk.spec.ts']);
  });
});

describe('the gate', () => {
  let w: Awaited<ReturnType<typeof world>>;
  afterEach(async () => { await w.clean(); });

  it('sends a test writer back for a permission line it skipped', async () => {
    w = await world();
    const real = make(w.paths.root);
    const gate = createGate({ ...w.deps, checks: { ...w.deps.checks, lintTests: real.lintTests }, models: { ...w.deps.models, load: async () => model } });
    const t = await w.task('SCR-003', { 'tests/SCR-003/screen.spec.ts': "test('T-006 RUL-002 borrows', async () => {});\n" }, { role: 'test-writer', lease: ['tests/SCR-003/'] });
    const verdict = await gate.submit(t.id);
    expect([verdict.verdict, t.done_failures]).toEqual(['fail', 1]);
    expect(verdict.text).toContain('No test names T-010');
  });

  it('does not ask again for a test that was left out, and judges new files although live has none of them', async () => {
    w = await world();
    const real = make(w.paths.root);
    const elsewhere = { check: 'X', file: 'shared/calls/other.ts', line: 1, symbol: null, code: 'X', message: 'a fault elsewhere' };
    const check = async (o: { appDir: string; paths?: string[] }) => {
      if (o.paths?.every((p) => !existsSync(join(o.appDir, p)))) throw new Error('None of these files is there'); // as the real check says
      return { verdict: 'fail', steps: [{ name: 'types', verdict: 'fail', problems: [elsewhere] }], text: '' };
    };
    const gate = createGate({ ...w.deps, checks: { ...w.deps.checks, lintTests: real.lintTests, check: check as never }, models: { ...w.deps.models, load: async () => model } });
    const t = await w.task('SCR-003', { 'tests/SCR-003/screen.spec.ts': "test('T-006 RUL-002 borrows', async () => {});\n" }, { role: 'test-writer', lease: ['tests/SCR-003/'], brief: { left_out: ['T-010'] } });
    const verdict = await gate.submit(t.id);
    expect(verdict.verdict).toBe('fail'); // not 'did-not-run', which waits for a person
    expect(verdict.text).toContain('a fault elsewhere');
    expect(verdict.text).not.toContain('No test names T-010');
  });

  it('does not ask a journey writer for the tests of the screens it walks through', async () => {
    w = await world();
    const real = make(w.paths.root);
    const gate = createGate({ ...w.deps, checks: { ...w.deps.checks, lintTests: real.lintTests }, models: { ...w.deps.models, load: async () => model } });
    const t = await w.task(null, { 'tests/journeys/J-1/walk.spec.ts': "test('SCR-003.title is reached', async () => {});\n" },
      { role: 'test-writer', screens: ['SCR-003'], area: 'journeys/J-1', lease: ['tests/journeys/J-1/'] });
    expect((await gate.submit(t.id)).text).not.toContain('No test names');
  });

  it('does not hold up a journey writer for a fault in the tests of a screen', async () => {
    w = await world();
    const fault = (file: string): Problem => ({ check: 'TL', file, line: 1, symbol: null, code: 'TL', message: `a fault in ${file}` }) as unknown as Problem;
    const gate = createGate({ ...w.deps, checks: { ...w.deps.checks, lintTests: async () => [fault('tests/SCR-003/screen.spec.ts'), fault('tests/journeys/J-1/walk.spec.ts')] }, models: { ...w.deps.models, load: async () => model } });
    const t = await w.task(null, { 'tests/journeys/J-1/walk.spec.ts': "test('J-1 walks', async () => {});\n" }, { role: 'test-writer', screens: ['SCR-003'], area: 'journeys/J-1', lease: ['tests/journeys/J-1/'] });
    const said = (await gate.submit(t.id)).text;
    expect([said.includes('a fault in tests/journeys/J-1/'), said.includes('a fault in tests/SCR-003/')]).toEqual([true, false]);
  });
});

describe('another screen in a screen test', () => {
  it('is refused while that screen is a placeholder, except its title', async () => {
    put('frontend/screens/SCR-001/Screen.tsx', 'export const isStub = true;\nexport default function Screen() { return null; }\n');
    put('frontend/screens/SCR-002/Screen.tsx', 'export default function Screen() { return null; }\n');
    put('tests/SCR-003/screen.spec.ts', "test('T-006 RUL-002 T-010 x', async ({ phone }) => {\n  await phone.id('SCR-001.go_in').click();\n  await phone.id('SCR-001.title');\n  await phone.id('SCR-002.title');\n  await phone.id('SCR-002.open');\n});\n");
    const said = (await checks.lintTests(dir, model, 'SCR-003')).filter((p) => p.message.includes('is not built yet'));
    expect(said.map((p) => p.symbol)).toEqual(['SCR-001.go_in']);
  });
});

describe('what the test writer is asked to write (C1)', () => {
  it('every tagged line once and the worlds the checks open by name, and never nothing at all', () => {
    for (const id of Object.keys(model.screens)) {
      const { tests, worlds } = testsFor(model, id);
      const ids = tests.map((t) => t.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const need of neededTests(model, model.screens[id]!)) expect(ids).toContain(need.id);
      for (const mode of Object.keys(model.screens[id]!.modes)) expect(worlds.map((w) => w.name)).toContain(mode);
      expect(tests.length + worlds.length).toBeGreaterThan(0);
    }
    // a line that only saves (no money or permission) is written too: the checks made by code do not prove what is saved
    expect(testsFor(model, 'SCR-003').tests.map((t) => t.id)).toContain('T-009');
  });
});
