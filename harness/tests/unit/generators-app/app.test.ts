import { posix } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { AppModel } from '../../../src/contracts/index.ts';
import { appOutputs, appSeeds, idsOf, isStub, lookProblems, placeholder, shell } from '../../../src/generators/app/index.ts';
import { action, model, screen, small } from './model.ts';
import { typeProblems } from './type-check.ts';

const text = (out: Map<string, string | Uint8Array>, path: string) => {
  const found = out.get(path);
  if (typeof found !== 'string') throw new Error(`no text file ${path}`);
  return found;
};
/** What Expo Router makes of a file under app/. */
const addressOf = (file: string) => `/${file.slice(4, -4).split('/').filter((s) => !/^\(.*\)$/.test(s) && s !== 'index').map((s) => s.replace(/^\[(.+)\]$/, ':$1')).join('/')}`;
const special = /_layout|\+not-found|__kit/;

describe('routes', () => {
  it('gives every screen exactly one route file, and the file resolves back to the path', () => {
    const app = small();
    const out = appOutputs(app);
    for (const one of Object.values(app.screens)) {
      const files = [...out.keys()].filter((path) => path.startsWith('app/') && !special.test(path) && text(out, path).includes(`screenRoute("${one.name}"`));
      expect(files, one.id).toHaveLength(1);
      expect(addressOf(files[0]!)).toBe(one.path);
      const source = /import Screen from '(.+)'/.exec(text(out, files[0]!))![1]!;
      expect(posix.join(posix.dirname(files[0]!), source)).toBe(`frontend/screens/${one.id}/Screen`);
    }
  });

  it('writes no second file for "/" when a screen owns it, and a start file when none does', () => {
    expect(text(appOutputs(small()), 'app/index.tsx')).toContain('screenRoute("home"');
    expect(text(appOutputs(model([screen('SCR-001', 'home', '/home')])), 'app/index.tsx')).toContain('StartScreen');
  });

  it.each([['/a/:x', '/a/:y'], ['/Tasks', '/tasks'], ['/a', '/a/']])('refuses two screens at one address: %s and %s', (one, two) => {
    expect(() => appOutputs(model([screen('SCR-001', 'one', one), screen('SCR-002', 'two', two)]))).toThrow(/SCR-001 and SCR-002 have the same path/);
  });

  it('turns names Expo Router or the server would take into plain ones, and routes.ts says the same path', () => {
    const out = appOutputs(model([screen('SCR-001', 'a', '/+html'), screen('SCR-002', 'b', '/(x)/index'), screen('SCR-003', 'c', '/api/list'), screen('SCR-004', 'd', '/x.web')]));
    const files = [...out.keys()].filter((path) => path.startsWith('app/') && !special.test(path) && path !== 'app/index.tsx').sort();
    expect(files).toEqual(['app/api-page/list.tsx', 'app/html.tsx', 'app/x-web.tsx', 'app/x/index-page.tsx']);
    for (const file of files) expect(text(out, 'shared/generated/routes.ts')).toContain(`path: "${addressOf(file)}"`);
  });

  it('has no (main) folder and no bar without main places', () => {
    const out = appOutputs(small());
    expect([...out.keys()].filter((path) => path.includes('(main)'))).toEqual([]);
    expect(text(out, 'shared/generated/routes.ts')).toContain('kind: "none"');
  });

  it('puts the main places of every role in one (main) group and keeps each role its own bar', () => {
    const app = model([screen('SCR-001', 'a', '/a'), screen('SCR-002', 'b', '/b'), screen('SCR-003', 'c', '/c')]);
    app.roles['ROL-002'] = { name: 'owner', who: [], first_screen: 'SCR-002', main_places: [] };
    app.look.navigation = { kind: 'bottom-bar', places: { 'ROL-001': ['SCR-001'], owner: ['SCR-002', 'SCR-001'] }, bar_on: ['SCR-003'] };
    const out = appOutputs(app);
    expect([...out.keys()].filter((path) => path.startsWith('app/(main)/')).sort()).toEqual(['app/(main)/_layout.tsx', 'app/(main)/a.tsx', 'app/(main)/b.tsx']);
    const routes = text(out, 'shared/generated/routes.ts');
    expect(routes).toContain('places: { member: ["a"], owner: ["b", "a"] }');
    expect(routes).toContain('barOn: ["c"]');
  });

  it('refuses a bar of more than 5 places', () => {
    const screens = [1, 2, 3, 4, 5, 6].map((n) => screen(`SCR-00${n}`, `s${n}`, `/s${n}`));
    const app = model(screens);
    app.look.navigation = { kind: 'bottom-bar', places: { 'ROL-001': screens.map((one) => one.id) }, bar_on: [] };
    expect(() => appOutputs(app)).toThrow(/6 places; 5 is the most/);
  });

  it('opens the sign-in page the first screen names when signed out, and the first screen when no sign-in exists', () => {
    const start = (app: AppModel) => /start: "(\w+)"/.exec(text(appOutputs(app), 'shared/generated/routes.ts'))![1];
    expect(start(model([
      screen('SCR-001', 'list', '/list', { not_allowed: 'Signed out: SCR-003 opens.' }), screen('SCR-002', 'help', '/help', { sign_in: 'not_needed' }), screen('SCR-003', 'welcome', '/w', { sign_in: 'not_needed' }),
    ]))).toBe('welcome');
    expect(start(model([screen('SCR-001', 'list', '/list', { sign_in: 'not_needed' }), screen('SCR-002', 'help', '/help', { sign_in: 'not_needed' })]))).toBe('list');
  });
});

describe('words, IDs, look', () => {
  it('types each placeholder and only the keys that have one', () => {
    const words = text(appOutputs(small()), 'shared/generated/words/index.ts');
    expect(words).toContain('"home.title": { name: WordValue };');
    expect(words).not.toContain('"home.go": {');
  });

  it('gives an ID to every part, input, button, reason, failure and moment', () => {
    const ids = idsOf(small().screens['SCR-001']!);
    expect(ids).toMatchObject({ root: 'SCR-001', parts: ['SCR-001.line', 'SCR-001.free'], inputs: ['SCR-001.words'], actions: ['SCR-001.go'] });
    expect(ids.messages).toEqual(expect.arrayContaining(['SCR-001.go.not_1', 'SCR-001.go.not_found', 'SCR-001.go.failed', 'SCR-001.go.done', 'SCR-001.words.error']));
  });

  it('has each look colour, own ones too, in light and dark', () => {
    const app = small();
    app.look.colours.shelf = { light: '#ABCDEF', dark: '#123456', used_for: '' };
    const css = text(appOutputs(app), 'global.css');
    expect(css.match(/--color-shelf: #ABCDEF;/g)).toHaveLength(2);
    expect(css.match(/--color-shelf: #123456;/g)).toHaveLength(1);
  });

  it('carries the top of the main places and the bar into the theme, and is plain where the look says nothing', () => {
    const values = (look: Partial<AppModel['look']>) => text(appOutputs({ ...small(), look: { ...small().look, ...look } }), 'frontend/theme/values.ts').replace(/\s+/g, ' ');
    expect(values({})).toContain('top: { band: false, pattern: null, strength: 0.12, round: false }');
    expect(values({ top: { style: 'band', pattern: 'waves', strength: 0.1, round: true }, bar: { form: 'floating', mark: 'pill' } })).toMatch(/top: \{ band: true, pattern: ["']waves["'], strength: 0.1, round: true, \}|top: \{ band: true, pattern: ["']waves["'], strength: 0.1, round: true \}/);
  });
  it('lists the pairs that cannot be read, and only those', () => {
    const app = small();
    expect(lookProblems(app.look)).toEqual([]);
    app.look.colours.text_on_main = { light: '#2A6A3C', dark: '#FFFFFF', used_for: '' };
    app.look.colours.main!.dark = 'green';
    expect(lookProblems(app.look).map((one) => [one.code, one.front, one.back, one.mode])).toEqual([['not_a_colour', 'main', '', 'dark'], ['contrast', 'text_on_main', 'main', 'light']]);
  });

  it('draws the icon as a real picture in the look colour', async () => {
    const icon = appOutputs(small()).get('shared/generated/brand/icon.png') as Uint8Array;
    const { data, info } = await sharp(icon).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height, info.channels]).toEqual([1024, 1024, 3]);
    expect([...data.subarray(0, 3)]).toEqual([0x13, 0x49, 0x25]);
  });
});

describe('safety and sameness', () => {
  it('gives the same bytes twice, also when the records come in another order', () => {
    const app = small();
    const turned = { ...app, screens: Object.fromEntries(Object.entries(app.screens).reverse()), words: { en: Object.fromEntries(Object.entries(app.words.en!).reverse()) } };
    const plain = (one: AppModel) => [...appOutputs(one), ...appSeeds(one)].map(([path, data]) => [path, Buffer.from(data).toString('base64')]).sort();
    expect(plain(turned)).toEqual(plain(app));
  });

  it('lets no text of the book out of its quotes, in code or CSS', () => {
    const evil = '"); alert(1); //`${x}`</Txt>*/ \u2028 \'} { @import "x";';
    const app = small();
    app.words.en!['home.title']!.text = evil;
    app.words.en![evil] = { text: evil, at: '', placeholders: [evil], by: 'book' };
    app.screens['SCR-001']!.title = evil;
    app.screens['SCR-001']!.parts['SCR-001.free']!.says = evil;
    app.components.MainButton = { ...app.components.MainButton!, job: evil, holds: evil, reader: evil, states: [evil, 'touched'] };
    app.look.name = evil;
    app.look.fonts[0]!.family = evil;
    app.look.colours[evil] = { light: '#FFFFFF', dark: '#000000', used_for: evil };
    expect(typeProblems(app, { 'frontend/screens/SCR-001/Shell.tsx': shell(app, 'SCR-001') })).toEqual([]);
    const css = text(appOutputs(app), 'global.css');
    expect(css.match(/[{]/g)).toHaveLength(css.match(/[}]/g)!.length);
    expect(css.match(/@import/g)).toHaveLength(2);
    app.look.colours.ground!.light = 'red; } body { display: none';
    expect(() => appOutputs(app)).toThrow(/#RRGGBB/);
  });
});

describe('seeds, placeholder, shell', () => {
  it('are stubs, and a real file that only talks about stubs is not', () => {
    const app = small();
    for (const [path, source] of appSeeds(app)) expect(isStub(source), path).toBe(true);
    expect(isStub(placeholder(app, 'SCR-001', 'x'))).toBe(true);
    expect(isStub("// export const isStub = true;\nexport const a = 'export const isStub = true;';")).toBe(false);
    expect(isStub('export const isStub = false;')).toBe(false);
    expect(isStub('export const isStub: boolean = true as const;')).toBe(true);
  });

  it('marks a component stub for the shell too, which passes over a bar that is not built yet', () => {
    const app = small();
    app.components.PlaceBar = { job: 'The bar of the main places.', holds: '', states: ['normal'], reader: '' } as never;
    const stub = appSeeds(app).get('frontend/kit/PlaceBar.tsx');
    expect(stub).toContain('PlaceBar.isStub = isStub;');
    expect(typeProblems(app)).toEqual([]);
  });

  it('the shell has every ID a test may look for on the page; the placeholder has only the root, its sentence and a way on', () => {
    const app = small();
    const ids = idsOf(app.screens['SCR-001']!);
    const source = shell(app, 'SCR-001');
    for (const id of [ids.root, ...ids.parts, ...ids.inputs, ...ids.actions]) expect(source.split(`testID="${id}"`), id).toHaveLength(2);
    const stand = placeholder(app, 'SCR-002', 'We could not build this page yet.');
    expect(stand).toContain('testID="SCR-002"');
    expect(stand).toContain('"We could not build this page yet."');
    expect(stand).toContain('go.back()');
  });

  it('a placeholder leads on only where nothing is missing', () => {
    const app = model([screen('SCR-001', 'a', '/a', { actions: { 'SCR-001.x': action({ leads_to: 'SCR-002' }), 'SCR-001.y': action({ leads_to: 'SCR-003' }) } }),
      screen('SCR-002', 'b', '/b/:id', { needs: [{ name: 'id', type: 'id', means: '', required: true }] }), screen('SCR-003', 'c', '/c')]);
    const source = placeholder(app, 'SCR-001', 'x');
    expect(source).toContain('go.c({})');
    expect(source).not.toContain('go.b(');
  });

  it('every generated file, seed, shell and placeholder type-checks', () => {
    const app = small();
    const more = Object.fromEntries(Object.keys(app.screens).map((id) => [`frontend/screens/${id}/Shell.tsx`, shell(app, id)]));
    expect(typeProblems(app, more)).toEqual([]);
  });

  it('a wrong word key, a missing value and wrong route values are type errors', () => {
    const wrong = "import { go, say } from '@runtime';\nsay('home.nothing');\nsay('home.title');\ngo.note_show({});\ngo.nowhere({});\nsay('home.title', { name: 'x' });\ngo.note_show({ note_id: '1' });\n";
    const lines = typeProblems(small(), { 'frontend/screens/SCR-001/wrong.ts': wrong }).map((one) => Number(/wrong\.ts:(\d+)/.exec(one)?.[1]));
    expect(lines).toEqual([2, 3, 4, 5]);
  });
});
