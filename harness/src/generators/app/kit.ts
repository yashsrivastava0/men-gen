/**
 * The app's own components: shared/generated/kit.ts, a stub for each, and a test that each draws in every declared state.
 * A component file exports the component by its book name, its props, and `examples`: one set of props for each state.
 * The gallery (app/__kit.tsx) and the test draw those examples.
 */
import type { AppModel, ComponentRecord } from '../../contracts/index.ts';
import { exportsFrom, imports } from './code.ts';
import { barPlaces } from './places.ts';
import { block, file, fileName, ident, note, quote, sortedKeys } from '../shared/text.ts';

/** A part of one of these names is the bar of the main places: the shell gives it `places` and `onGo`. The same list is template/runtime/shell/bar-parts.ts. */
export const BAR_NAMES: readonly string[] = ['PlaceBar', 'PlacesBar', 'TabBar', 'BottomBar', 'NavigationBar', 'Bar'];

/** The part code adds to every app with main places: the shell puts it into the coloured top of each (screenRoute.tsx). */
export const TOP_ART = 'TopArt';

export function kitFiles(model: AppModel): Map<string, string> {
  const out = new Map<string, string>();
  const names = sortedKeys(model.components).map(ident);
  out.set('shared/generated/kit.ts', file([
    exportsFrom('*', '../../frontend/base'),
    ...(names.length ? ['', '// A name written here wins over the same name in base.'] : []),
    ...names.map((name) => exportsFrom(`{ ${name}, type ${name}Props }`, `../../frontend/kit/${fileName(name)}`)),
  ]));
  if (names.length) out.set('tests/generated/kit/kit.unit.test.tsx', kitTest(model, names));
  return out;
}

export function kitStubs(model: AppModel): Map<string, string> {
  return new Map(sortedKeys(model.components).map((name) => [
    `frontend/kit/${fileName(ident(name))}.tsx`,
    BAR_NAMES.includes(name) ? barStub(model, name, model.components[name]!) : name === TOP_ART ? topArtStub(model.components[name]!) : kitStub(name, model.components[name]!),
  ]));
}

function statesOf(component: ComponentRecord): string[] {
  const states = [...new Set(component.states.filter((state) => state.trim()))];
  return states.length ? states : ['normal'];
}

/**
 * One file for all parts: each test file loads React Native anew, a second and more, and a kit has 17 parts. Each part is
 * loaded in its own place, so one that cannot be loaded fails alone.
 */
function kitTest(model: AppModel, names: string[]): string {
  const bar = names.some((name) => BAR_NAMES.includes(name));
  return file([
    imports(bar ? '{ fireEvent, render, screen }' : '{ render }', '@testing-library/react-native'),
    ...(bar ? [imports('type { ComponentType }', 'react'), imports('type { BarProps }', '../../../frontend/base')] : []),
    '',
    'function load<T>(part: () => T): T | null {',
    '  try {',
    '    return part();',
    '  } catch (error) {',
    "    it('can be loaded', () => { throw error; });",
    '    return null;',
    '  }',
    '}',
    ...names.flatMap((name) => ['', ...partTest(name, statesOf(model.components[name]!))]),
  ]);
}

function partTest(name: string, states: string[]): string[] {
  const path = quote(`../../../frontend/kit/${name}`);
  return [
    `describe(${quote(`kit ${name}`)}, () => {`,
    `  const part = load(() => jest.requireActual<typeof import(${path})>(${path}));`,
    '  if (!part) return;',
    `  const examples: Record<string, import(${path}).${name}Props | undefined> = part.examples;`,
    '  // the states of the book, and what else the part says it can show',
    `  const states = [...new Set([...${block(states)}, ...Object.keys((examples as object | undefined) ?? {})])];`,
    '  // Waiting: a stub is neither a pass nor a fault. The tests count from the moment the stub mark is gone.',
    "  const waiting = 'isStub' in part && part.isStub === true;",
    `  const ${name} = part.${name};`,
    '  (waiting ? it.skip : it).each(states)(\'draws: %s\', async (state) => {',
    '    const example = examples[state];',
    `    if (!example) throw new Error(\`${name} has no example for the state "\${state}". Add it to \\\`examples\\\`.\`);`,
    `    await render(<${name} {...example} />);`,
    '  });',
    ...(BAR_NAMES.includes(name) ? barTest(name) : []),
    '});',
  ];
}

/**
 * The bar of the main places must lead somewhere. A part with the mark `drawsPlaces` shows a button for each place and each
 * one goes there; a part without the mark is not used by the shell, so it may not look like a bar.
 */
function barTest(name: string): string[] {
  return [
    "  (waiting ? it.skip : it)('as the bar of the main places: a button for each place, and it leads there', async () => {",
    '    const places = [',
    "      { route: 'first', label: 'First place', active: true, testID: 'bar.first' },",
    "      { route: 'second', label: 'Second place', active: false, testID: 'bar.second' },",
    '    ];',
    '    const onGo = jest.fn();',
    `    const Drawn = ${name} as unknown as ComponentType<BarProps> & { drawsPlaces?: boolean };`,
    '    await render(<Drawn places={places} onGo={onGo} />);',
    '    if (Drawn.drawsPlaces !== true) {',
    "      const shown = screen.queryByTestId('bar.first') ?? screen.queryByText('First place') ?? screen.queryByLabelText('First place');",
    `      if (shown) throw new Error('${name} draws the places but lacks the line "${name}.drawsPlaces = true": the app shows the ready bar in its place. Add the line.');`,
    '      return;',
    '    }',
    `    if (!screen.queryByTestId('bar.first') || !screen.queryByTestId('bar.second')) throw new Error('${name} must draw one button for each of \`places\`, with testID={place.testID}.');`,
    "    await fireEvent.press(screen.getByTestId('bar.second'));",
    "    expect(onGo).toHaveBeenLastCalledWith('second');",
    '    // a touch frees itself on the next frame: let that run before Jest takes its world away',
    '    await new Promise((done) => setTimeout(() => done(null), 50));',
    '  });',
  ];
}

/** The stub of the bar is a whole bar already: the ready one of frontend/base, with the props the shell gives. */
function barStub(model: AppModel, name: string, component: ComponentRecord): string {
  const states = statesOf(component);
  const [first] = Object.values(barPlaces(model));
  const shown = first?.length ? first.map((id) => model.screens[id]!) : [{ name: 'first', title: 'First place' }, { name: 'second', title: 'Second place' }];
  const places = shown.map((screen, at) => ({ route: screen.name, label: screen.title || screen.name, active: at === 0 }));
  return file([
    `// ${name}: a stub made by code. Build the real part here, then take both lines with isStub out.`,
    '// This is the bar of the main places. The app gives it `places` and `onGo`: draw one button for each place, with',
    '// testID={place.testID}, its label, the one that is `active` marked, and onGo(place.route) when it is pressed.',
    ...note('Job', component.job),
    ...note('Holds', component.holds, 1200),
    ...note('Screen reader', component.reader),
    imports('* as base', '../base'),
    '',
    'export const isStub = true;',
    '',
    `export type ${name}State =${states.map((state) => `\n  | ${quote(state)}`).join('')};`,
    '',
    `export interface ${name}Props extends base.BarProps {`,
    `  state?: ${name}State;`,
    '}',
    '',
    `const places: base.BarPlace[] = ${block(places)};`,
    '',
    '/** One set of props for each state, and for what else the part can show: busy, grey, long words. The gallery draws them all. */',
    `export const examples: Record<string, ${name}Props | undefined> = {`,
    ...states.map((state) => `  ${quote(state)}: { state: ${quote(state)}, places, onGo: () => undefined },`),
    '};',
    '',
    `export function ${name}({ places, onGo, label, className, style }: ${name}Props) {`,
    '  return <base.Bar places={places} onGo={onGo} label={label} className={className} style={style} />;',
    '}',
    '',
    '/** The shell knows by this that the part is not built yet. Take it out together with the other isStub line. */',
    `${name}.isStub = isStub;`,
    '/** Keep this line: only a part that carries it is used as the bar of the app; without it the ready bar stands. */',
    `${name}.drawsPlaces = true;`,
  ], null);
}

/** One drawing for each main place; its states are the names of their routes. */
function topArtStub(component: ComponentRecord): string {
  const places = statesOf(component);
  return file([
    `// ${TOP_ART}: a stub made by code. Draw the real ones here, then take both lines with isStub out.`,
    ...note('Job', component.job),
    ...note('Holds', component.holds, 1200),
    imports('* as base', '../base'),
    '',
    'export const isStub = true;',
    '',
    `export interface ${TOP_ART}Props { place: ${places.map((place) => quote(place)).join(' | ')} }`,
    '',
    `export const examples: Record<string, ${TOP_ART}Props | undefined> = {`,
    ...places.map((place) => `  ${quote(place)}: { place: ${quote(place)} },`),
    '};',
    '',
    `export function ${TOP_ART}({ place }: ${TOP_ART}Props) {`,
    "  return <base.Drawing field={[96, 96]} width={150} testID={`top-art.${place}`}><base.Circle cx={48} cy={48} r={44} fill=\"none\" /></base.Drawing>;",
    '}',
    '',
    '/** The shell knows by this that the part is not built yet. Take it out together with the other isStub line. */',
    `${TOP_ART}.isStub = isStub;`,
  ], null);
}

function kitStub(name: string, component: ComponentRecord): string {
  const states = statesOf(component);
  const touched = /touch|press|tap|button|chosen|selected|switch/i.test([component.job, ...component.states].join(' '));
  const typed = /typed|typing|keyboard|field|letters are written/i.test([component.job, ...component.states].join(' '));
  return file([
    `// ${name}: a stub made by code. Build the real part here, then take both lines with isStub out.`,
    ...note('Job', component.job),
    ...note('Holds', component.holds, 1200),
    ...note('Screen reader', component.reader),
    imports('type { ReactNode }', 'react'),
    imports('* as base', '../base'),
    '',
    'export const isStub = true;',
    '',
    `export type ${name}State =${states.map((state) => `\n  | ${quote(state)}`).join('')};`,
    '',
    `export interface ${name}Props {`,
    `  state?: ${name}State;`,
    '  testID?: string;',
    '  /** the words it shows, already through `say` */',
    '  text?: string;',
    ...(touched ? ['  onPress?: () => void;'] : []),
    ...(typed ? ['  value?: string;', '  onChange?: (value: string) => void;'] : []),
    '  children?: ReactNode;',
    '}',
    '',
    '/** One set of props for each state, and for what else the part can show: busy, grey, long words. The gallery draws them all. */',
    `export const examples: Record<string, ${name}Props | undefined> = {`,
    ...states.map((state) => `  ${quote(state)}: { state: ${quote(state)} },`),
    '};',
    '',
    `export function ${name}({ testID, text, state, children }: ${name}Props) {`,
    '  return (',
    '    <base.Column testID={testID}>',
    `      <base.Txt>{text ?? ${quote(name)}}</base.Txt>`,
    '      {state ? <base.Txt>{state}</base.Txt> : null}',
    '      {children}',
    '    </base.Column>',
    '  );',
    '}',
    '',
    // MainPlaces.tsx reads it: a stub named as the bar must not take the place of the ready bar, or no tab can be pressed
    '/** The shell knows by this that the part is not built yet. Take it out together with the other isStub line. */',
    `${name}.isStub = isStub;`,
  ], null);
}

