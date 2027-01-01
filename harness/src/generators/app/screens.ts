/**
 * Screens written by code from their sheet (design 2.7):
 * the placeholder says honestly that a page is not there and has a way on; the shell draws everything and does nothing,
 * so a test that passes on it proves nothing (design 7.7, step 6).
 */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { HarnessError } from '../../core/index.ts';
import { file, fileName, literal, ordered, property, quote } from '../shared/text.ts';
import { imports } from './code.ts';
import { fullId } from './ids.ts';
import { jumpsOf, mainScreens } from './places.ts';

export const SEED_LINE = 'This page is being built.';
const WAYS_OUT = 4;
/** the ready field with a label of frontend/base/input */
const FIELD = 'Field';

function screenOf(model: AppModel, id: string): ScreenModel {
  const screen = Object.hasOwn(model.screens, id) ? model.screens[id] : undefined;
  if (!screen) throw new HarnessError('not_found', `There is no screen ${id} in the app model.`, { screen: id });
  return screen;
}

export function screenSeeds(model: AppModel): Map<string, string> {
  return new Map(Object.keys(model.screens).sort().map((id) => [`frontend/screens/${fileName(id)}/Screen.tsx`, placeholder(model, id, SEED_LINE)]));
}

/** A text of the app as an expression: `say(…)` when the words hold the key, else the book's text. */
function spoken(model: AppModel, key: string, text: string, value: string): string {
  const language = model.app.languages[0] ?? '';
  const languages = [language, ...Object.keys(model.words)];
  if (!key || !languages.some((one) => Object.hasOwn(model.words[one] ?? {}, key))) return quote(text);
  const names = [...new Set(languages.flatMap((one) => model.words[one]?.[key]?.placeholders ?? []))].sort();
  return names.length ? `say(${quote(key)}, { ${names.map((name) => `${property(name)}: ${literal(value)}`).join(', ')} })` : `say(${quote(key)})`;
}

/** The ready pieces a stand-in uses. An app component with the same name would win in @kit, so then they come from base itself. */
function kitImports(model: AppModel, body: string[]): string[] {
  const used = ['ButtonBase', FIELD, 'Screen', 'Txt'].filter((name) => name === 'Screen' || body.some((line) => line.includes(`<${name} `) || line.includes(`<${name}>`)));
  const names = (from: string[]) => `{ ${from.map((name) => (name === 'Screen' ? 'Screen as Page' : name)).join(', ')} }`;
  const [own, ready] = [used.filter((name) => Object.hasOwn(model.components, name)), used.filter((name) => !Object.hasOwn(model.components, name))];
  return [...(ready.length ? [imports(names(ready), '@kit')] : []), ...(own.length ? [imports(names(own), '../../base')] : [])];
}

const titleOf = (model: AppModel, screen: ScreenModel) => spoken(model, `${screen.name}.title`, screen.title || screen.name, '…');

export function placeholder(model: AppModel, id: string, say: string): string {
  const screen = screenOf(model, id);
  const main = mainScreens(model);
  // Ways on that need nothing this page does not have. The bar already leads to the main places.
  const out = jumpsOf(model, screen).map((other) => model.screens[other]!)
    .filter((other) => other.id !== id && !main.has(other.id) && !other.needs.some((need) => need.required) && !/:|\{/.test(other.path))
    .slice(0, WAYS_OUT);
  const buttons = out.map((other) => `      <ButtonBase testID=${quote(`${id}.way_on:${other.name}`)} label={${titleOf(model, other)}} onPress={() => go.${other.name}({})} />`);
  const back = main.has(id) ? [] : [`      <ButtonBase testID=${quote(`${id}.way_on:back`)} label="Back" onPress={() => go.back()} />`];
  const body = [
    // the title keeps its ID, so a test of another screen can say it landed here before this page is built
    `      <Txt ${Object.keys(screen.parts).some((key) => fullId(id, key) === `${id}.title`) ? `testID=${quote(`${id}.title`)} ` : ''}role="title" heading={1}>{${titleOf(model, screen)}}</Txt>`,
    `      <Txt>{${quote(say)}}</Txt>`,
    ...buttons,
    ...back,
  ];
  const uses = ['go', 'say'].filter((name) => body.some((line) => line.includes(`${name}.`) || line.includes(`${name}(`)));
  return file([
    `// ${screen.id}: a stand-in made by code. The real page takes the place of this whole file.`,
    ...kitImports(model, body),
    ...(uses.length ? [imports(`{ ${uses.join(', ')} }`, '@runtime')] : []),
    '',
    'export const isStub = true;',
    '',
    'export default function Screen() {',
    '  return (',
    `    <Page testID=${quote(screen.id)}>`,
    ...body,
    '    </Page>',
    '  );',
    '}',
  ], null);
}

export function shell(model: AppModel, id: string): string {
  const screen = screenOf(model, id);
  const at = <T>(record: Record<string, T>, order: string[]) => ordered(record, order).map((key) => [key, record[key]!] as const);
  const inputs = at(screen.inputs, screen.order.inputs);
  const body = [
    `      <Txt role="title" heading={1}>{${titleOf(model, screen)}}</Txt>`,
    ...at(screen.parts, screen.order.parts).map(([key, part]) => `      <Txt testID=${quote(fullId(id, key))}>{${spoken(model, part.word, part.says || part.what, '…')}}</Txt>`),
    ...inputs.map(([key, input], i) => `      <${FIELD} testID=${quote(fullId(id, key))} label={${spoken(model, input.word, input.label, '…')}} value={typed[${i}] ?? ''} onChange={(text) => setTyped({ ...typed, [${i}]: text })} />`),
    ...at(screen.actions, screen.order.actions).map(([key, action]) => `      <ButtonBase testID=${quote(fullId(id, key))} label={${spoken(model, action.word, action.label, '…')}} onPress={nothing} />`),
  ];
  const has = (tag: string) => body.some((line) => line.includes(`<${tag} `));
  return file([
    `// ${id}: a shell made by code. Every part is drawn and nothing works. It only proves that tests can fail.`,
    ...(inputs.length ? [imports('{ useState }', 'react')] : []),
    ...kitImports(model, body),
    ...(body.some((line) => line.includes('say(')) ? [imports('{ say }', '@runtime')] : []),
    '',
    'export const isStub = true;',
    ...(has('ButtonBase') ? ['const nothing = () => undefined;'] : []),
    '',
    'export default function Screen() {',
    ...(inputs.length ? ['  const [typed, setTyped] = useState<Record<number, string>>({});'] : []),
    '  return (',
    `    <Page testID=${quote(id)}>`,
    ...body,
    '    </Page>',
    '  );',
    '}',
  ], null);
}
