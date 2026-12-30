/**
 * The app's own components: shared/generated/kit.ts, a stub for each, and a test that each draws in every declared state.
 * A component file exports the component by its book name, its props, and `examples`: one set of props for each state.
 * The gallery (app/__kit.tsx) and the test draw those examples.
 */
import type { AppModel, ComponentRecord } from '../../contracts/index.ts';
import { exportsFrom, imports } from './code.ts';
import { block, file, fileName, ident, note, quote, sortedKeys } from '../shared/text.ts';

export function kitFiles(model: AppModel): Map<string, string> {
  const out = new Map<string, string>();
  const names = sortedKeys(model.components).map(ident);
  out.set('shared/generated/kit.ts', file([
    exportsFrom('*', '../../frontend/base'),
    ...(names.length ? ['', '// A name written here wins over the same name in base.'] : []),
    ...names.map((name) => exportsFrom(`{ ${name}, type ${name}Props }`, `../../frontend/kit/${fileName(name)}`)),
  ]));
  for (const name of names) out.set(`tests/generated/kit/${name}.unit.test.tsx`, kitTest(name, statesOf(model.components[name]!)));
  return out;
}

export function kitStubs(model: AppModel): Map<string, string> {
  return new Map(sortedKeys(model.components).map((name) => [`frontend/kit/${fileName(ident(name))}.tsx`, kitStub(name, model.components[name]!)]));
}

function statesOf(component: ComponentRecord): string[] {
  const states = [...new Set(component.states.filter((state) => state.trim()))];
  return states.length ? states : ['normal'];
}

function kitTest(name: string, states: string[]): string {
  return file([
    imports('{ render }', '@testing-library/react-native'),
    imports('* as part', `../../../frontend/kit/${name}`),
    '',
    `const states: string[] = ${block(states)};`,
    '// Waiting: a stub is neither a pass nor a fault. The tests count from the moment the stub mark is gone.',
    "const waiting = 'isStub' in part && part.isStub === true;",
    `const examples: Record<string, part.${name}Props | undefined> = part.examples;`,
    `const ${name} = part.${name};`,
    '',
    `describe(${quote(`kit ${name}`)}, () => {`,
    '  (waiting ? it.skip : it).each(states)(\'draws: %s\', async (state) => {',
    '    const example = examples[state];',
    `    if (!example) throw new Error(\`${name} has no example for the state "\${state}". Add it to \\\`examples\\\`.\`);`,
    `    await render(<${name} {...example} />);`,
    '  });',
    '});',
  ]);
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
    '/** One set of props for each state. The gallery and the tests draw exactly these. */',
    `export const examples: Record<${name}State, ${name}Props> = {`,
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

