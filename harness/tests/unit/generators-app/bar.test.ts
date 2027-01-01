/**
 * The bar of the main places (requirement 8): the part a book names as its bar starts as a whole bar, and its own test
 * fails when it draws no tabs. Run on the reference app as it is put together, with the template's Jest and tsc.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BAR_PARTS, ownBar } from '../../../template/runtime/shell/bar-parts.ts';
import { kit as practiceKit } from '../../../src/compose/practice/kit.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { appOutputs, appSeeds, isStub } from '../../../src/generators/app/index.ts';
import { BAR_NAMES } from '../../../src/generators/app/kit.ts';
import { createGenerators } from '../../../src/generators/index.ts';
import { assemble, loadReferenceModel } from '../../fixtures/reference-app/assemble.ts';
import { model, screen, small } from './model.ts';
import { typeProblems } from './type-check.ts';

const component = { id: 'CMP-09', job: 'The bar of the main places.', holds: 'The places.', states: ['normal'], used_on: [], reader: '', by: 'book' as const };
const PART = 'frontend/kit/PlaceBar.tsx';
const TEST = 'tests/generated/kit/kit.unit.test.tsx';

describe('the part that is the bar', () => {
  it('is known by the same names to the generators and to the shell', () => {
    expect([...BAR_NAMES]).toEqual([...BAR_PARTS]);
  });

  it('is the app\'s own only when it is built and says that it draws the places', () => {
    const draws = { drawsPlaces: true };
    expect(ownBar({ TabBar: draws })).toBe(draws);
    expect(ownBar({ PlaceBar: {}, Bar: {} })).toBeUndefined();
    expect(ownBar({ PlaceBar: { isStub: true, drawsPlaces: true } })).toBeUndefined();
  });

  it.each(BAR_NAMES)('starts as a whole bar with the model\'s places: %s', (name) => {
    const app = model([screen('SCR-001', 'home', '/home', { title: 'Home' }), screen('SCR-002', 'mine', '/mine', { title: 'My notes' })]);
    app.look.navigation = { kind: 'bottom-bar', places: { 'ROL-001': ['SCR-001', 'SCR-002'] }, bar_on: [] };
    app.components = { [name]: component };
    const stub = appSeeds(app).get(`frontend/kit/${name}.tsx`)!;
    expect(isStub(stub)).toBe(true);
    expect(stub).toContain(`${name}.drawsPlaces = true;`);
    expect(stub).toContain('<base.Bar places={places} onGo={onGo}');
    expect(stub).toContain('{ route: "mine", label: "My notes", active: false }');
    expect(appOutputs(app).get(TEST)).toContain('as the bar of the main places');
    expect(typeProblems(app)).toEqual([]);
  });

  it('is only the bar: another part gets no such test and no mark', () => {
    const app = small();
    expect(appSeeds(app).get('frontend/kit/MainButton.tsx')).not.toContain('drawsPlaces');
    expect(appOutputs(app).get(TEST)).not.toContain('bar of the main places');
  });
});

interface Ran { code: number; said: string }
const run = (app: string, tool: string, args: string[]) => new Promise<Ran>((done) => {
  execFile(join(app, 'node_modules/.bin', tool), args, { cwd: app, timeout: 150_000, maxBuffer: 4_000_000, env: { ...process.env, CI: '1' } },
    (error, out, err) => done({ code: error ? 1 : 0, said: `${out}\n${err}`.slice(-6000) }));
});

describe('in an assembled app', () => {
  let app = '';
  let given: AppModel;
  let stub = '';
  let practice = '';

  beforeAll(async () => {
    app = join(await realpath(await mkdtemp(join(tmpdir(), 'bar-app-'))), 'app');
    await assemble(app, createGenerators());
    given = await loadReferenceModel();
    given.components = { ...given.components, PlaceBar: component };
    await createGenerators().generate(given, app);
    await createGenerators().seed(given, app);
    stub = await readFile(join(app, PART), 'utf8');
    practice = practiceKit(given).files.find((file) => file.path === PART)!.content;
  }, 120_000);
  afterAll(async () => { if (app) await rm(join(app, '..'), { recursive: true, force: true }); });

  const kitTest = async (source: string) => {
    await writeFile(join(app, PART), source);
    return run(app, 'jest', ['--config', join(app, 'jest.config.js'), '--forceExit', '--testNamePattern', '^kit (PlaceBar) ', '--runTestsByPath', TEST]);
  };

  it('the stub waits, and the built bar with the mark passes', async () => {
    const waiting = await kitTest(stub);
    expect([waiting.code, /\d+ skipped/.test(waiting.said), /\d passed/.test(waiting.said)], waiting.said).toEqual([0, true, false]);
    const built = await kitTest(stub.replace('export const isStub = true;\n', '').replace('PlaceBar.isStub = isStub;\n', ''));
    expect([built.code, /2 passed/.test(built.said)], built.said).toEqual([0, true]);
  }, 180_000);

  it('the practice kit\'s part draws no tabs and passes without the mark: the shell then shows the ready bar', async () => {
    expect(practice).not.toContain('drawsPlaces');
    const plain = await kitTest(practice);
    expect(plain.code, plain.said).toBe(0);
    const typed = await run(app, 'tsc', ['--noEmit']);
    expect(typed.code, typed.said).toBe(0);
  }, 180_000);

  it('a part that cannot be loaded fails alone', async () => {
    await writeFile(join(app, PART), "throw new Error('the part is broken');\nexport {};\n");
    const all = await run(app, 'jest', ['--config', join(app, 'jest.config.js'), '--forceExit', '--runTestsByPath', TEST]);
    expect([all.code, /Tests: +1 failed/.test(all.said)], all.said).toEqual([1, true]);
    expect(all.said).toContain('kit PlaceBar › can be loaded');
    expect(all.said).toContain('the part is broken');
  }, 180_000);

  it('a part that says it is the bar and draws no tabs fails', async () => {
    const empty = await kitTest(`${practice}\nPlaceBar.drawsPlaces = true;\n`);
    expect(empty.code).toBe(1);
    expect(empty.said).toContain('PlaceBar must draw one button for each of `places`');
  }, 180_000);

  it('a bar that forgot the mark fails, or it would never be shown', async () => {
    const unmarked = await kitTest(stub.replace('export const isStub = true;\n', '').replace('PlaceBar.isStub = isStub;\n', '').replace('PlaceBar.drawsPlaces = true;\n', ''));
    expect(unmarked.code).toBe(1);
    expect(unmarked.said).toContain('lacks the line');
  }, 180_000);
});
