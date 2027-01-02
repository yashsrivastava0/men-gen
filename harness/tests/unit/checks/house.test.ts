/** Every house rule of design 7.4: one bad example it catches, one tricky good example it leaves alone. */
import { describe, expect, it } from 'vitest';
import { HOUSE_RULES, runHouseRules } from '../../../src/checks/house/index.ts';
import { openSource } from '../../../src/checks/source.ts';
import { referenceModel } from './model.ts';

const model = referenceModel();
const S = 'frontend/screens/SCR-003/Screen.tsx';
const K = 'frontend/kit/Card.tsx';
const C = 'shared/calls/tools/getTool.ts';
const R = 'shared/rules/dates.ts';
const write = Object.entries(model.calls).find(([, c]) => c.writes)![0];
const read = Object.entries(model.calls).find(([, c]) => !c.writes)![0];
const word = Object.keys(model.words[model.app.languages[0]!]!).sort()[0]!;
const anInput = Object.values(model.screens).flatMap((x) => Object.values(x.inputs))[0]!;
const asked = { ...model.screens['SCR-003']!, inputs: { ...model.screens['SCR-003']!.inputs, 'SCR-003.cups': { ...anInput, type: 'whole_number', limits: '1 to 6' } } };
// SCR-003 is a main place here, with the coloured top of the look
const [role, who] = Object.entries(model.roles)[0]!;
const topped = { ...model, look: { ...model.look, top: { style: 'band' as const } }, roles: { ...model.roles, [role]: { ...who, main_places: [...who.main_places, 'SCR-003'] } } };
const ctx = { model: topped, screen: asked, classes: new Set(['color-main', 'text-title']), spoken: new Set(['Cordless drill']) };
const RT = "import { server, go, say, shared, useAction, tid } from '@runtime';\n";
const ids = (path: string, code: string) => [...new Set(runHouseRules(openSource(path, code), ctx).map((p) => p.check))];

const CASES: [rule: string, path: string, bad: string, good: string][] = [
  ['HR-03', S, "import { View } from 'react-native';", "import type { ViewStyle } from 'react-native';\nimport { Row as View } from '@kit';"],
  ['HR-04', S, "const s = <Row style={{ color: '#222' }} />;", "// not '#222'\nconst n = <Row style={{ padding: 0, flex: 1 }} accessibilityRole=\"none\" />;"],
  ['HR-05', S, 'const s = <Row className="w-[13px]" />;', 'const s = <Row className="dark:bg-main px-4 text-title flex-row" />;'],
  ['HR-06', S, 'function Header() { return <Row />; }\nconst s = <Header />;', 'function SectionHeader() { return <Row />; }\nconst s = <SectionHeader />;'],
  ['HR-07', S, 'const s = <Words>Hello</Words>;', `${RT}const s = <Words>{say('${word}', {} as never)} · </Words>;`],
  ['HR-08', S, `${RT}const s = say('no.such.word');`, "const say = (k: string) => k;\nconst s = say('no.such.word');"],
  ['HR-09', S, `${RT}go.no_such_screen();`, `${RT}go.back();\nconst router = 'push';`],
  ['HR-10', S, "void fetch('/x');", 'const fetch = (a: string) => a;\nfetch("x"); // fetch()'],
  ['HR-11', S, `${RT}async function a() { await server.${read}({}); }`, `${RT}async function a() { const r = await server.${read}({}); if (!r.ok) return; use(r.value); }`],
  ['HR-12', S, 'const d = new Date();', 'interface A { Date: string }\nconst a = { Date: 1 };\ntype D = Date;'],
  ['HR-13', S, 'setTimeout(() => 1, 5);', "const o = { setTimeout: 1 };\nuse(o.setTimeout, 'setTimeout');"],
  ['HR-14', S, 'const r = Math.random();', 'const r = Math.round(1.5);'],
  ['HR-15', S, '// @ts-ignore\nconst a = 1;', "const a = '@ts-ignore any';\nconst any = 2; use(any);"],
  ['HR-16', S, 'try { a(); } catch {}', 'try { a(); } catch (e) { log(e); }\nasync function b() {}\nvoid b();'],
  ['HR-17', S, 'if (__DEV__) a();', 'const window = 1; use(window); // __DEV__'],
  ['HR-18', S, "const t = 'Cordless drill';", "// Cordless drill\nconst t = 'drill';"],
  ['HR-19', S, "import { Platform } from 'react-native';", "const Platform = { OS: 'x' }; use(Platform.OS);"],
  ['HR-20', S, "import { Alert } from 'react-native';", "import { Alert } from '@kit';"],
  ['HR-21', S, 'const b = <Press onPress={f} />;', 'const b = <Press onPress={f} testID="SCR-003.back" />;\nconst c = <Press {...p} onPress={f} />;'],
  ['HR-22', S, 'const b = <Row testID="SCR-003.nothing" />;', 'const b = ok ? <Row testID="SCR-003.title" /> : <Col testID="SCR-003.title" />;'],
  ['HR-23', S, "import Animated from 'react-native-reanimated';", "// react-native-reanimated\nconst Animated = 1;"],
  ['HR-24', K, "import { BlurView } from 'expo-blur';", "const a = 'expo-blur';"],
  ['HR-25', S, "const p = <Pic source={{ uri: 'https://x.io/a.png' }} />;", "const p = <Pic source={asset('ast_1')} />;\nconst l = 'http';"],
  ['HR-26', S, `${RT}function X() { useEffect(() => { void server.${write}({}); }, []); }`, `${RT}function X() { useEffect(() => { void server.${read}({}); }, []); const f = async () => { const r = await server.${write}({}); return r.ok; }; return <B testID="SCR-003.title" onPress={f} />; }`],
  ['HR-27', S, 'const a = x.toFixed(2);', 'const a = x.toString();\nconst b = { toFixed: 1 };'],
  ['HR-28', S, "console.log('x');", 'const console = { log: f }; console.log("x");'],
  ['HR-29', S, `${RT}shared.me.set({ a: 1 });`, `${RT}const me = shared.me.get();`],
  ['HR-30', C, "import { readFileSync } from 'node:fs';", "import { handle } from '@server';"],
  ['HR-31', R, 'let last = 0;\nexport const a = () => last;', "import type { Me } from '@runtime';\nexport function a(n: number) { let x = n; x += 1; return x; }"],
  ['HR-32', S, "import { ButtonBase } from '@kit';\nconst b = <ButtonBase testID=\"SCR-003.title\" fill=\"card\" />;", "import { ButtonBase, Column, Txt } from '@kit';\nconst b = <Column style={{ flex: 1 }}><Txt style={{ flexShrink: 1 }}>a</Txt><ButtonBase testID=\"SCR-003.title\" label=\"a\" busy={false} /></Column>;"],
  ['HR-33', S, 'const a = <NumberField testID="SCR-003.cups" />;', 'const a = <Stepper testID="SCR-003.cups" label="a" />;'],
  ['HR-34', S, 'const a = <Screen testID="SCR-003" band={false} />;', 'const a = <Screen testID="SCR-003" header={{ title, large: true }} band={{ tone: "main" }} />;'],
  ['HR-35', K, 'export function Note({ testID, text }: P) { return <Column><Txt testID={`${testID}.text`}>{text}</Txt></Column>; }', 'export function Note({ testID, text }: P) { return <Column testID={testID}><Txt testID={`${testID}.text`}>{text}</Txt></Column>; }'],
  ['HR-36', S, 'const a = <Screen testID="SCR-003" gap={0.5}><Txt testID="SCR-003.title" /></Screen>;', 'const a = <Screen testID="SCR-003" gap={2}><Column gap={0.5}><Txt testID="SCR-003.title" /></Column></Screen>;'],
];

describe('about belongs to a row (HR-22)', () => {
  it('is refused with the value the page was opened with, and fine with an item', () => {
    const need = model.screens['SCR-003']!.needs[0]!.name;
    const hook = (about: string) => `${RT}function X({ ${need} }: V) { const a = useAction(server.${write}, { id: 'SCR-003.borrow', about: ${about} }); return <Row testID="SCR-003.title" />; }`;
    expect(ids(S, hook(need))).toContain('HR-22');
    expect(ids(S, hook('item.id'))).toEqual([]);
    expect(ids(S, hook(`item.${need}`))).toEqual([]);
  });
});

describe('one look in an app (HR-32)', () => {
  const part = Object.keys(model.components)[0]!;
  it('refuses the bare touch and a restyled part, however they are imported', () => {
    expect(ids(S, "import { Press } from '@kit';")).toContain('HR-32');
    expect(ids(S, "import { IconButton as Round } from '../../base';\nconst b = <Round style={s} />;")).toContain('HR-32');
    expect(ids(S, "import * as kit from '@kit';\nconst b = <kit.Field className=\"px-4\" />;")).toContain('HR-32');
  });
  it('leaves the parts of the app’s own kit alone', () => {
    expect(ids(S, `import { ${part} } from '@kit';\nconst b = <${part} style={s} />;`)).not.toContain('HR-32');
    expect(ids(K, "import { Press } from '../base';\nconst b = <Press style={s} />;")).not.toContain('HR-32');
  });
});

describe('a small number is stepped, not typed (HR-33)', () => {
  it('names the range and the part to use; a wide range is typed', () => {
    const found = (screen: typeof asked) => runHouseRules(openSource(S, '<NumberField testID="SCR-003.cups" />;'), { ...ctx, screen }).filter((p) => p.check === 'HR-33').map((p) => p.message);
    expect(found(asked)).toEqual([expect.stringContaining('min={1} max={6}')]);
    expect(found({ ...asked, inputs: { 'SCR-003.cups': { ...asked.inputs['SCR-003.cups']!, limits: '1 to 500' } } })).toEqual([]);
  });
});

describe('a library the owner added by settings', () => {
  it('may be imported by a screen; one that was not added may not', () => {
    const found = (libraries: string[]) => runHouseRules(openSource(S, "import Fuse from 'fuse.js';\nimport { x } from 'fuse.js/basic';\nimport pad from 'left-pad';"), { ...ctx, libraries }).map((p) => p.message);
    expect(found([])).toHaveLength(3);
    expect(found(['fuse.js'])).toEqual([expect.stringContaining('"left-pad"')]);
  });
});

describe('house rules (design 7.4)', () => {
  it('has one case for each rule', () => expect(CASES.map((c) => c[0]).sort()).toEqual(HOUSE_RULES.map((r) => r.id).sort()));
  it.each(CASES)('%s catches the bad example and not the good one', (rule, path, bad, good) => {
    expect(ids(path, bad)).toContain(rule);
    expect(ids(path, good)).not.toContain(rule);
  });
});

describe('the top of the look (HR-34) and the test ID of a part (HR-35)', () => {
  it('leaves a page that is no main place alone, and a look with a plain top', () => {
    const plain = '<Screen testID="SCR-003" band={false} />;';
    expect(ids(S, '<Screen testID="SCR-003" header={{ title }} />;')).toContain('HR-34');
    const found = (m: typeof model) => runHouseRules(openSource(S, plain), { ...ctx, model: m }).map((p) => p.check);
    expect(found(model)).not.toContain('HR-34');
    expect(found({ ...topped, look: { ...topped.look, top: { style: 'plain' } } })).not.toContain('HR-34');
  });
  it('takes a part that hands its ID on by a function or an object', () => {
    for (const body of ['<Txt testID={subId(testID, "a")} />', '<Base {...{ testID }} />', '<Base id={testID} />']) {
      expect(ids(K, `export function Note({ testID }: P) { return ${body}; }`)).not.toContain('HR-35');
    }
  });
});
