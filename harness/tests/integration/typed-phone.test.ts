/**
 * The typed checks under real phone conditions, and a stored sound, on the reference app with faults put in (no model).
 * TC-18 (dark mode) must catch a colour that reads only in the light look; TC-19 (a refused permission) must catch a
 * touch that is met with nothing and a screen that breaks; TC-20 (the keyboard open) must catch a field that is then
 * covered. What is right must pass. A browser stands in for the phone.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { typedSpec } from '../../src/checks/typed/index.ts';
import type { AppModel, ScreenModel } from '../../src/contracts/index.ts';
import { findBrowser, sha256 } from '../../src/core/index.ts';
import { createGenerators } from '../../src/generators/index.ts';
import { assemble, loadReferenceModel } from '../fixtures/reference-app/assemble.ts';

const LOCK = '/tmp/mobigen-heavy.lock';
let app = '';
let server: ChildProcess | null = null;
let said = '';
const results = new Map<string, { status: string; text: string }>();

function run(command: string, args: string[], env: Record<string, string> = {}): Promise<{ code: number | null; text: string }> {
  return new Promise((done, refuse) => {
    const child = spawn(command, args, { cwd: app, env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    child.stdout.on('data', (piece) => { text += String(piece); });
    child.stderr.on('data', (piece) => { text += String(piece); });
    child.once('error', refuse);
    child.once('close', (code) => done({ code, text: text.slice(-8000) }));
  });
}
const bin = (name: string) => join(app, 'node_modules/.bin', name);
/** One heavy step at a time on a shared machine: a Mac has `lockf`, Linux has `flock`. */
const heavy = (command: string, args: string[], env: Record<string, string> = {}) =>
  process.platform === 'darwin' ? run('lockf', ['-k', LOCK, command, ...args], env) : run('flock', ['-o', LOCK, command, ...args], env);

/** Half a second of a tone, as a small WAV file. */
function tone(): Buffer {
  const samples = 4000;
  const data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i += 1) data.writeInt16LE(Math.round(Math.sin(i / 3) * 8000), i * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8); head.write('fmt ', 12);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(8000, 24); head.writeUInt32LE(16000, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

/** Puts lines into a screen of the reference app; a place that is not found is a fault of this test. */
async function change(screen: string, edits: [string, string][]): Promise<void> {
  const path = join(app, `frontend/screens/${screen}/Screen.tsx`);
  let source = await readFile(path, 'utf8');
  for (const [at, to] of edits) {
    expect(source, `${screen} has no "${at}"`).toContain(at);
    source = source.replace(at, to);
  }
  await writeFile(path, source);
}

const button = (screen: string, name: string, press: string) => `<ButtonBase testID="${screen}.${name}" label="${name}" onPress={${press}} />`;

/** The sheet's actions of these buttons: they call nothing and lead nowhere. */
function withActions(screen: ScreenModel, names: string[]): ScreenModel {
  const blank = { call: '', leads_to: '', sends: {}, hands_over: {}, failures: {}, answer_lost: '', no_internet: '' };
  return { ...screen, actions: { ...screen.actions, ...Object.fromEntries(names.map((name) => [`${screen.id}.${name}`, { ...screen.actions[Object.keys(screen.actions)[0]!]!, ...blank }])) } };
}

beforeAll(async () => {
  app = join(await realpath(await mkdtemp(join(tmpdir(), 'typed-phone-'))), 'app');
  const generators = createGenerators();
  await assemble(app, generators);

  const sound = tone();
  await writeFile(join(app, '..', 'ping.wav'), sound);
  const model: AppModel = await loadReferenceModel();
  model.assets = { ...model.assets, ast_ping: { file: join(app, '..', 'ping.wav'), kind: 'sound', title: 'Ping', source: 'made for this test', licence: 'own', may_ship: 'yes', sha256: sha256(sound) } };
  const record = (ability: string, screens: string[]) => ({ id: '', asked_when: 'after a touch', asks_with: `The app asks for ${ability}.`, if_refused: 'The app says so.', iphone: '', android: '', expo_part: '', screens });
  model.phone = { location: record('your place', ['SCR-001', 'SCR-002', 'SCR-003']), camera: record('the camera', ['SCR-001']) };
  await generators.generate(model, app);

  // SCR-001: one intro that reads only in the light look (dark fault), one silent refusal, one silent refusal behind the
  // app's own question; and what is right: a refusal that is told, a camera that falls back to the chooser, a sound.
  await change('SCR-001', [
    ["from '@runtime';", "from '@runtime';\nimport { ask, phone } from '@runtime';\nimport { asset } from '@generated/assets';"],
    ['const [empty, setEmpty] = useState(false);', "const [empty, setEmpty] = useState(false);\n  const [told, setTold] = useState(false);\n  const [played, setPlayed] = useState('');"],
    ['<Txt testID="SCR-001.intro">', "<Txt testID=\"SCR-001.intro\" style={{ color: '#2a2a2a' }}>"],
    ['    </Frame>', [
      button('SCR-001', 'silent', "async () => { if ((await phone.location.ask()) !== 'granted') return; setTold(false); }"),
      button('SCR-001', 'asks_first', "async () => { if (await ask({ title: 'May we?', yes: 'Yes', testID: 'SCR-001.may' })) await phone.location.ask(); }"),
      button('SCR-001', 'told', "async () => { if ((await phone.location.ask()) !== 'granted') setTold(true); }"),
      '{told ? <Txt testID="SCR-001.no_place">Your place is off.</Txt> : null}',
      button('SCR-001', 'picture', "async () => { const got = await phone.camera.take(); if (!got.ok) await phone.photos.pick(); }"),
      button('SCR-001', 'play', "async () => { const got = await phone.sound.play(asset('ast_ping')); setPlayed(got.ok ? 'played' : got.code); }"),
      '{played ? <Txt testID="SCR-001.played">{played}</Txt> : null}',
      '    </Frame>',
    ].join('\n      ')],
  ]);
  // SCR-002: says already when it opens that the place is off, so the silent button below is in order
  await change('SCR-002', [
    ["from '@runtime';", "from '@runtime';\nimport { phone } from '@runtime';\nimport { useEffect, useState } from 'react';"],
    ["const me = useShared('me');", "const me = useShared('me');\n  const [off, setOff] = useState(false);\n  useEffect(() => { void phone.location.status().then((now) => setOff(now === 'blocked')); }, []);"],
    ['      {me?.name ? <Txt testID="SCR-002.hello">', `      {off ? <Txt testID="SCR-002.no_place">Your place is off.</Txt> : null}\n      ${button('SCR-002', 'near', '() => { void phone.location.ask(); }')}\n      {me?.name ? <Txt testID="SCR-002.hello">`],
  ]);
  // SCR-003: breaks when the place is refused; and with room for the keyboard taken, something lies over its field
  await change('SCR-003', [
    ["from '@runtime';", "from '@runtime';\nimport { phone } from '@runtime';\nimport { useEffect } from 'react';\nimport { useWindowDimensions, View } from 'react-native';"],
    ["const me = useShared('me');", "const me = useShared('me');\n  const short = useWindowDimensions().height < 600;\n  useEffect(() => { void phone.location.status().then((now) => { if (now === 'blocked') throw new Error('no place, no screen'); }); }, []);"],
    ['<ButtonBase testID="SCR-003.borrow"', '{short ? <View testID="SCR-003.lid" style={{ marginTop: -90, height: 90 }} /> : null}\n          <ButtonBase testID="SCR-003.borrow"'],
  ]);

  // the typed checks as the harness runs them: from a folder of their own, told where the tests lie
  const sheet: AppModel = { ...model, screens: { ...model.screens, 'SCR-001': withActions(model.screens['SCR-001']!, ['silent', 'asks_first', 'told', 'picture', 'play']), 'SCR-002': withActions(model.screens['SCR-002']!, ['near']) } };
  await copyFile(join(app, 'tests/SCR-002/states/ada-looks.json'), join(app, 'tests/SCR-002/states/typical.json'));
  await copyFile(join(app, 'tests/SCR-003/states/drill-free.json'), join(app, 'tests/SCR-003/states/free.json'));
  // the everyday world of a screen that is opened with a value, as the test writer must write it
  const everyday = JSON.parse(await readFile(join(app, 'tests/SCR-003/states/drill-free.json'), 'utf8')) as Record<string, unknown>;
  await writeFile(join(app, 'tests/SCR-003/states/typical.json'), JSON.stringify({ ...everyday, route: { name: 'tool_show', values: { tool_id: 'tool-drill' } } }));
  const own = join(app, '.out/typed-proof');
  await mkdir(own, { recursive: true });
  for (const id of ['SCR-001', 'SCR-002', 'SCR-003']) {
    const text = typedSpec(sheet, id);
    await writeFile(join(own, `${id}.spec.ts`), text);
    await writeFile(join(app, `tests/${id}/typed.spec.ts`), text); // for the type check below
  }
  await writeFile(join(own, 'sound.spec.ts'), [
    "import { expect, test } from '../../runtime/testing';",
    "test('the stored sound plays', async ({ world }) => {",
    "  await world.load({ base: 'typical', user: null });",
    '  const phone = await world.phone(null);',
    "  await phone.open('sign_in');",
    '  const file = phone.page.waitForResponse((answer) => /ping[^/]*\\.wav/.test(answer.url()));',
    "  await phone.id('SCR-001.play').click();",
    "  expect((await file).headers()['content-type']).toBe('audio/wav');",
    "  await expect(phone.id('SCR-001.played')).toHaveText('played');",
    '});', '',
  ].join('\n'));
  await writeFile(join(own, 'playwright.config.mjs'), `export default { testDir: ${JSON.stringify(own)}, testMatch: ['*.spec.ts'], workers: 1, retries: 0, timeout: 45000, expect: { timeout: 5000 },
  grep: /TC-(1[789]|20) |the stored sound/, outputDir: ${JSON.stringify(join(own, 'files'))}, reporter: [['json', { outputFile: ${JSON.stringify(join(own, 'report.json'))} }]], use: { launchOptions: { executablePath: ${JSON.stringify(findBrowser(chromium.executablePath()) ?? '')} } } };\n`);
}, 180_000);

afterAll(async () => {
  if (server && server.exitCode === null) {
    const ended = new Promise((done) => server!.once('exit', done));
    server.kill('SIGTERM');
    await ended;
  }
  if (app) await rm(join(app, '..'), { recursive: true, force: true });
});

interface Spec { title: string; tests: { results: { status: string; errors?: { message?: string }[] }[] }[] }
interface Suite { specs?: Spec[]; suites?: Suite[] }

test('the screens and the generated checks have no type error', async () => {
  const { code, text } = await run(bin('tsc'), ['--noEmit']);
  expect(text).toBe('');
  expect(code).toBe(0);
  for (const id of ['SCR-001', 'SCR-002', 'SCR-003']) await rm(join(app, `tests/${id}/typed.spec.ts`));
});

describe('in a browser', () => {
  beforeAll(async () => {
    const made = await heavy(bin('expo'), ['export', '--platform', 'web', '--output-dir', '.out/web'], { EXPO_PUBLIC_MDE_MODE: 'test' });
    expect(made.code, made.text).toBe(0);
    server = spawn(bin('tsx'), ['runtime/server/main.ts'], {
      cwd: app, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, MDE_MODE: 'test', MDE_STORE: 'memory', MDE_PORT: '0', MDE_DATA: join(app, '.out/data'), MDE_WEB: join(app, '.out/web'), MDE_LOG: join(app, '.out/app.jsonl') },
    });
    const port = await new Promise<string>((found, refuse) => {
      const read = (piece: unknown) => { said += String(piece); const line = said.match(/^READY (\d+)/m); if (line) found(line[1]!); };
      server!.stdout!.on('data', read);
      server!.stderr!.on('data', read);
      server!.once('exit', () => refuse(new Error(`the app server ended: ${said.slice(-3000)}`)));
    });
    const ran = await heavy(bin('playwright'), ['test', '--config', '.out/typed-proof/playwright.config.mjs'], { MDE_URL: `http://127.0.0.1:${port}`, MDE_TESTS_DIR: join(app, 'tests') });
    const report = JSON.parse(await readFile(join(app, '.out/typed-proof/report.json'), 'utf8').catch(() => { throw new Error(ran.text); })) as { suites?: Suite[] };
    const walk = (suite: Suite) => {
      for (const spec of suite.specs ?? []) {
        const last = spec.tests[0]!.results.at(-1)!;
        results.set(spec.title, { status: last.status, text: (last.errors ?? []).map((e) => e.message ?? '').join('\n') });
      }
      suite.suites?.forEach(walk);
    };
    report.suites?.forEach(walk);
  }, 600_000);

  const passes = (title: string) => expect(results.get(title), `${title}\n${results.get(title)?.text ?? 'did not run'}`).toMatchObject({ status: 'passed' });
  const fails = (title: string, why: RegExp) => {
    expect(results.get(title), title).toMatchObject({ status: 'failed' });
    expect(results.get(title)!.text).toMatch(why);
  };

  test('no check was skipped, also not for a screen that needs a written starting state', () => {
    expect([...results].filter(([, r]) => r.status === 'skipped').map(([title]) => title)).toEqual([]);
    expect(results.size).toBeGreaterThan(15);
  });

  test('dark mode: a colour that reads only in the light look is caught, and only there', () => {
    passes('TC-17 SCR-001 keeps its layout on a small phone and with large text');
    fails('TC-18 SCR-001 keeps its text readable in dark mode', /SCR-001\.intro[^\n]*to 1/);
    passes('TC-18 SCR-002 keeps its text readable in dark mode');
    passes('TC-18 SCR-003 keeps its text readable in dark mode');
  });

  test('a refused permission: a touch met with nothing is caught', () => {
    fails('TC-19 SCR-001.silent answers when location is refused', /nothing on the screen says so/);
    fails('TC-19 SCR-001.asks_first answers when location is refused', /nothing on the screen says so/);
  });

  test('a refused permission: words, another way, words said at opening, and a touch that asks nothing all pass', () => {
    passes('TC-19 SCR-001 stands when location is refused');
    passes('TC-19 SCR-001.told answers when location is refused');
    passes('TC-19 SCR-001.picture answers when camera is refused');
    passes('TC-19 SCR-001.play answers when location is refused');
    passes('TC-19 SCR-002.near answers when location is refused');
  });

  test('a refused permission: a screen that breaks is caught', () => {
    fails('TC-19 SCR-003 stands when location is refused', /no place, no screen|not_clean/);
  });

  test('the keyboard open: a covered field is caught, a field and its button in reach pass', () => {
    passes('TC-20 SCR-001 keeps its fields and buttons in reach with the keyboard open');
    fails('TC-20 SCR-003 keeps its fields and buttons in reach with the keyboard open', /SCR-003\.note is hidden when the keyboard is open/);
  });

  test('a stored sound is served as sound and plays after a touch', () => passes('the stored sound plays'));
});
