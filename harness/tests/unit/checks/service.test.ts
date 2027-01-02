/** The service on real files in a temp folder: steps, stop rules, stubs, faults, fingerprint, typed file, checklist, test lint. */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { beforeEach, describe, expect, it } from 'vitest';
import { contrastProblems, coverageOf, createChecks, overlapProblems, targetProblems, type ChecksDeps } from '../../../src/checks/index.ts';
import type { CheckReport, CheckService, FaultRecord, Generators, HarnessConfig, Problem, Processes, RequestRecord, StateStore, TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths, systemClock } from '../../../src/core/index.ts';
import { referenceModel } from './model.ts';

const model = referenceModel();
const SCREEN = 'frontend/screens/SCR-003/Screen.tsx';
let live: string; let checks: CheckService; let requests: RequestRecord[]; let deps: ChecksDeps;
const put = (path: string, text: string) => { const p = join(live, path); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
const task = (files: string[]) => ({ id: 'tsk_1', role: 'fixer', screen: 'SCR-003', screens: [], change: null, lease: ['frontend/screens/SCR-003/'], files: files.map((path) => ({ path, action: 'write', sha256: null })) }) as unknown as TaskRecord;
const run = (...files: string[]) => checks.check({ appDir: live, task: task(files), model });
const step = (r: CheckReport, name: string) => r.steps.find((s) => s.name === name)!;

beforeEach(() => {
  const dir = mkdtempSync(join(tmpdir(), 'checks-'));
  const paths = { ...buildPaths(dir, 'app'), template: join(dir, 'template') };
  live = paths.live;
  mkdirSync(live, { recursive: true }); mkdirSync(paths.template);
  writeFileSync(join(paths.template, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, module: 'esnext', moduleResolution: 'bundler', jsx: 'preserve', types: [], lib: ['es2024'] }, include: ['**/*.ts', '**/*.tsx'] }));
  requests = [];
  deps = {
    paths, clock: systemClock, processes: {} as Processes,
    config: { settings: { tests: { per_screen_max: null }, repairs: { per_group: 5 } } } as unknown as HarnessConfig,
    state: { requests: () => requests, hasBuild: () => false } as unknown as StateStore,
    generators: { isGenerated: (p: string) => p.startsWith('shared/generated/'), isStub: () => false } as unknown as Generators,
  };
  checks = createChecks(deps);
});

describe('check (design 7.3)', () => {
  it('a check that did not run gets its 2 retries here, so its callers ask once', async () => {
    put(SCREEN, "export const isStub = true;\nexport default function Screen() { return null; }\n");
    let ticks = 0; // the clock is read twice for each step
    const counted = createChecks({ ...deps, clock: { ...systemClock, ms: () => { ticks += 1; return systemClock.ms(); } } });
    const r = await counted.whole(live, model);
    expect([r.verdict, step(r, 'lint').why, ticks / (2 * r.steps.length)]).toEqual(['did-not-run', 'ESLint is not in the libraries of the copy', 3]);
  });
  it('stops after a file that does not parse: later steps did not run, and that is no pass', async () => {
    put(SCREEN, 'export default function Screen( {');
    const r = await run(SCREEN);
    expect(r.verdict).toBe('fail');
    expect(['house', 'types', 'lint', 'book', 'unit'].map((n) => step(r, n).verdict)).toEqual(Array(5).fill('did-not-run'));
    expect(r.text.split('\n')[0]).toMatch(/^check: fail {2}parse fail, house did-not-run/);
  });
  it('finds a type error, a missing lint program, a file outside the lease; the same text twice', async () => {
    put(SCREEN, "export default function Screen() { const n: number = 'x'; return n; }\n");
    put('shared/rules/a.ts', 'export const a = 1;\n');
    const r = await run(SCREEN, 'shared/rules/a.ts');
    expect(step(r, 'types').problems.map((p) => [p.check, p.symbol])).toEqual([['TS2322', 'Screen']]);
    expect(step(r, 'lint')).toMatchObject({ verdict: 'did-not-run', why: 'ESLint is not in the libraries of the copy' });
    expect(step(r, 'lease').problems.map((p) => p.file)).toEqual(['shared/rules/a.ts']);
    expect((await run(SCREEN, 'shared/rules/a.ts')).text).toBe(r.text);
    put(SCREEN, 'export default function Screen() { const n: number = 1; return n; }\n');
    expect(step(await run(SCREEN), 'types').verdict).toBe('pass');
  });
  it('does not hold the shared parts of a change to screens that are rewritten after them', async () => {
    put('shared/rules/a.ts', 'export const a = 1;\n');
    put(SCREEN, "import { b } from '../../../shared/rules/a';\nexport default function Screen() { return b; }\n");
    const shared = (stage: string) => checks.check({ appDir: live, model, task: { ...task(['shared/rules/a.ts']), role: 'editor', screen: null, screens: ['SCR-003'], lease: ['shared/rules/'], brief: { stage } } as unknown as TaskRecord });
    expect(step(await shared('shape'), 'types')).toMatchObject({ verdict: 'pass', problems: [] });
    expect(step(await shared('screens'), 'types').problems.map((p) => p.check)).toEqual(['TS2305']);
  });
  it('names what the sheet lists and the code has not', async () => {
    put(SCREEN, 'export default function Screen() { return null; }\n');
    expect(step(await run(SCREEN), 'book').problems.map((p) => p.symbol)).toContain('SCR-003.title');
  });
  it('skips the rules on a starter file, and calls it a stub in check only', async () => {
    put(SCREEN, "export const isStub = true;\nexport default function Screen() { const a = '#222'; return a; }\n");
    const r = await run(SCREEN);
    expect(step(r, 'house').verdict).toBe('pass');
    expect(step(r, 'book').problems.map((p) => p.check)).toEqual(['BK-stub']);
    expect(step(await checks.whole(live, model), 'book').verdict).toBe('pass');
  });
  it('asks a handler for each failure it can answer, not for the broken server the runtime answers itself', async () => {
    const m = structuredClone(model);
    m.calls['giveBack']!.errors = { server: { status: 500, when: 'the server failed' }, mail_lost: { status: 502, when: 'no mail went out' }, not_found: { status: 404, when: 'no such tool' } };
    const path = 'shared/calls/tools/giveBack.ts';
    put(path, "import { handle } from '@server';\nexport default handle('giveBack', async () => ({ tool: null }));\n");
    const r = await checks.check({ appDir: live, model: m, task: { ...task([path]), role: 'calls', screen: null, area: 'tools', lease: ['shared/calls/tools/'] } as unknown as TaskRecord });
    expect(step(r, 'book').problems.filter((p) => p.check === 'BK-error').map((p) => p.got)).toEqual(['mail_lost', 'not_found']);
  });
  it('accepts an exception only from an answered request', async () => {
    put(SCREEN, 'export default function Screen() { console.log(1); return null; }\n');
    const item = { id: 'req_1', task: 'tsk_1', screen: 'SCR-003', items: [{ kind: 'exception', what: 'HR-28 for now', why: 'x' }] };
    requests = [{ status: 'open', ...item } as unknown as RequestRecord];
    expect(step(await run(SCREEN), 'house').verdict).toBe('fail');
    requests = [{ status: 'answered', ...item } as unknown as RequestRecord];
    const r = await run(SCREEN);
    expect(step(r, 'house').verdict).toBe('pass');
    expect(r.text).toContain('allowed exceptions: HR-28 (req_1)');
  });
  it('quick finds a missing file and a missing name', async () => {
    put('frontend/screens/SCR-003/a.ts', 'export const one = 1;\n');
    put(SCREEN, "import { two } from './a';\nimport b from './b';\n");
    expect((await checks.quick(live, SCREEN)).map((p) => p.message)).toEqual([expect.stringContaining('has no "two"'), expect.stringContaining('"./b" does not exist')]);
  });
});

describe('faults (design 7.17)', () => {
  const p = (line: number, screen: string): Problem => ({ check: 'TS2339', file: 'frontend/kit/Card.tsx', line, symbol: 'Card', message: 'x', screen });
  it('keeps the key when only the line moves, groups across screens, and marks shared', () => {
    expect(checks.faultsOf([p(3, 'SCR-001')], null)[0]!.key).toBe(checks.faultsOf([p(9, 'SCR-001')], null)[0]!.key);
    const two = checks.faultsOf([p(3, 'SCR-001'), p(3, 'SCR-002')], null);
    expect(new Set(two.map((f) => f.group)).size).toBe(1);
    expect(two.map((f) => f.sorted_as)).toEqual(['shared', 'shared']);
  });
  it('gives a fault in the file of a screen to that screen, whoever found it', () => {
    const found = checks.faultsOf([{ check: 'HR-34', file: 'frontend/screens/SCR-005/Screen.tsx', message: 'x' } as Problem, { check: 'HR-35', file: 'frontend/kit/Card.tsx', message: 'x' } as Problem], null);
    expect(Object.fromEntries(found.map((f) => [f.check, f.screen]))).toEqual({ 'HR-34': 'SCR-005', 'HR-35': null });
  });
  it('writes the report in the form of the design', () => {
    const fault = { ...checks.faultsOf([{ ...p(3, 'SCR-001'), expected: 'a', got: 'b' }], null)[0]!, id: 'flt_1', attempts: 2 } as FaultRecord;
    const text = checks.report(fault, { task: null, tries: 2, triesMax: 3, log: ['line'], diff: '+1 -1', earlier: ['one'] });
    expect(text).toMatch(/^flt_1 {2}group: TS2339 \/ Card\.tsx \/ Card\nscreen SCR-001 {3}check TS2339\ntries used 2 of 3 {5}group attempts 2 of 5/);
    expect(text).toContain('expected: a\ngot:      b\n');
  });
});

describe('from the model', () => {
  it.each(Object.keys(model.screens))('typed file of %s parses, and says the same twice', (id) => {
    const text = checks.typedSpec(model, id);
    const sf = ts.createSourceFile('a.ts', text, ts.ScriptTarget.ESNext, true);
    expect((sf as unknown as { parseDiagnostics: unknown[] }).parseDiagnostics).toEqual([]);
    expect(text).toMatch(/test\("TC-01 /);
    expect(checks.typedSpec(model, id)).toBe(text);
  });
  it('typed checks read the states of tests/<SCR>/ wherever they run from, and sign somebody in where the screen needs it (design 7.5, 7.8)', () => {
    for (const s of Object.values(model.screens)) {
      const text = checks.typedSpec(model, s.id);
      expect(text).toContain(`process.env.MDE_TESTS_DIR ?? join(dirname(test.info().file), '..'), "${s.id}", 'states'`);
      expect(/^const USER: string \| null = null;$/m.test(text)).toBe(s.sign_in !== 'needed' || !model.demo.rows.some((row) => row.set === 'typical' && row.thing === model.shared['me']?.fields['id']?.refers_to));
    }
  });
  it('lists every part; a result on an old fingerprint is stale', () => {
    const row = checks.checklist(model).find((r) => r.item === 'SCR-003.title')!;
    expect(row.kind).toBe('part');
    const rec = { item: row.item, check: 'TC-02', screen: 'SCR-003', verdict: 'pass' as const, unsteady: false, fingerprint: 'a', commit: 'c', at: '1' };
    expect([coverageOf(row, [], {}), coverageOf(row, [rec], { 'SCR-003': 'a' }), coverageOf(row, [rec], { 'SCR-003': 'b' })]).toEqual(['not-run', 'passed', 'stale']);
  });
  it('fingerprint changes with an imported file and the look, not with another screen', async () => {
    put('frontend/kit/Card.tsx', 'export default 1;\n');
    put('frontend/kit/Other.tsx', 'export default 1;\n');
    put(SCREEN, "import Card from '../../kit/Card';\nexport default Card;\n");
    const first = await checks.fingerprint(live, model, 'SCR-003');
    put('frontend/kit/Other.tsx', 'export default 2;\n'); put('frontend/screens/SCR-001/Screen.tsx', 'export default 1;\n');
    expect(await checks.fingerprint(live, model, 'SCR-003')).toBe(first);
    put('frontend/kit/Card.tsx', 'export default 2;\n');
    const second = await checks.fingerprint(live, model, 'SCR-003');
    expect(second).not.toBe(first);
    expect(await checks.fingerprint(live, { ...model, look: { ...model.look, corner: model.look.corner + 1 } }, 'SCR-003')).not.toBe(second);
  });
  it('a screen opened with values needs its everyday world, and a world nobody wrote is listed as not run', async () => {
    const screen = Object.values(model.screens).find((s) => s.needs.some((n) => n.required))!;
    put(`tests/${screen.id}/screen.spec.ts`, `test('${screen.id}.title', async () => {});\n`);
    const said = async (): Promise<string> => (await checks.lintTests(live, model, screen.id)).map((p) => p.message).join('\n');
    expect(await said()).toContain(`Write tests/${screen.id}/states/typical.json`);
    put(`tests/${screen.id}/states/typical.json`, '{"base":"typical"}');
    expect(await said()).not.toContain('states/typical.json');
    expect(await said()).toContain('does not say what the screen opens with'); // it would open empty
    const values = Object.fromEntries(screen.needs.map((n) => [n.name, 'row-1']));
    put(`tests/${screen.id}/states/typical.json`, JSON.stringify({ base: 'typical', route: { name: 'x', values } }));
    expect(await said()).not.toContain('what the screen opens with');
    expect(checks.typedSpec(model, screen.id)).toContain("${written ? 'skipped, ' : ''}did-not-run: no starting state");
  });
  it('test lint: only, sleep, unknown line, unknown ID and state', async () => {
    put('tests/SCR-003/screen.spec.ts', "test.only('SCR-003.title works', async ({ world, page }) => { await world.load('none'); await page.waitForTimeout(5); a.id('SCR-003.zzz'); });\ntest('no line', async () => {});\n");
    put('tests/SCR-003/states/bad.json', '{"base":"huge"}');
    const text = (await checks.lintTests(live, model, 'SCR-003')).map((p) => p.message).join('\n');
    for (const part of ['test.only is not allowed', 'waits a fixed time', 'names no line', '"SCR-003.zzz" is not an ID', '"none" is not there', 'Write "base": "typical"']) expect(text).toContain(part);
  });
  it('judges contrast, size and overlap from numbers', () => {
    expect(contrastProblems('S', [{ id: 'a', colour: '#777777', behind: '#ffffff', large: false }, { id: 'b', colour: '#777777', behind: '#ffffff', large: true }]).map((p) => p.symbol)).toEqual(['a']);
    const box = { x: 0, y: 0, width: 50, height: 50 };
    expect(targetProblems('S', [{ id: 'a', ...box }, { id: 'b', ...box, height: 30 }]).map((p) => p.symbol)).toEqual(['b']);
    expect(overlapProblems('S', [{ id: 'a', ...box }, { id: 'b', ...box, x: 25 }, { id: 'c', ...box, floats: true }])).toHaveLength(1);
  });
});
