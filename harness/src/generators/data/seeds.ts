/** Files code writes once, where nothing is yet: call stubs, empty rules, demo additions and upgrade steps (design 2.7). */
import type { AppModel, CallRecord } from '../../contracts/index.ts';
import { block, file, importLine, note, quote, sortedEntries } from '../shared/text.ts';
import { shapeVersion } from './things.ts';

const STUB = 'export const isStub = true;';

export function dataSeeds(model: AppModel): Map<string, string> {
  const out = new Map<string, string>();
  for (const [name, call] of sortedEntries(model.calls)) out.set(`shared/calls/${call.area}/${name}.ts`, callStub(model, name, call));
  out.set('shared/rules/index.ts', file([
    '// The rules of the app as plain functions, one file for each topic, exported here. The runtime reads `gate` and `keep`.',
    STUB, "export { gate } from './gate';", "export { keep } from './state-keep';",
  ], null));
  out.set('shared/rules/gate.ts', file([
    '// Who may open which screen, beyond "signed in" and the role: null lets the person through, a route name sends them there.',
    STUB,
    'export interface Asked { route: string; user: unknown; role: string | null; shared: Record<string, unknown> }',
    'export function gate(_asked: Asked): string | null {', '  return null;', '}',
  ], null));
  out.set('shared/rules/state-keep.ts', file([
    '// When a shared value is emptied or loaded again, where the book says it in words.',
    ...sortedEntries(model.shared).flatMap(([name, value]) => [...note(`${name} is kept`, value.kept), ...value.emptied_when.flatMap((text) => note(`${name} is emptied`, text)), ...value.reload_after.flatMap((text) => note(`${name} is loaded again`, text))]),
    STUB,
    '/** What is asked, and when. `event` is what just happened; `now` is the app clock. */',
    'export interface Asked { event: string; now: string; user: string | null; call?: string }',
    '/** shared value -> keep it or empty it; a value without a function follows its settings in the model */',
    "export const keep: Record<string, (value: never, asked: Asked) => 'keep' | 'empty'> = {};",
  ], null));
  out.set('shared/rules/examples.ts', file([
    '// Turns the plain numbers of a rule example into real values and calls the exported rule function. Never does the sum itself.',
    STUB,
    'export type Adapter = (given: Record<string, number | number[]>) => number | Promise<number>;',
    '/** rule ID -> adapter; a rule without one is reported as waiting */',
    'export const examples: Record<string, Adapter | undefined> = {};',
  ], null));
  out.set('shared/demo/index.ts', file([
    '// More demo rows beside those of the book. Dates are distances: `@day+3`, `@moment-1T18:40`.',
    importLine('{ DemoRow, DemoSetName }', '../../runtime/contract', true),
    STUB,
    'export const extra: Record<DemoSetName, DemoRow[]> = { typical: [], full: [], broken: [], empty: [] };',
  ], null));
  upgradeSeeds(model, out);
  return out;
}

function callStub(model: AppModel, name: string, call: CallRecord): string {
  return file([
    `// ${name} (${note('', call.id).join('').slice(5)}): ${call.method} ${note('', call.path).join('').slice(5)}`,
    ...note('Does', call.does), ...note('Whose', call.whose),
    ...note('Who', call.sign_in ? call.who.map((who) => model.roles[who]?.name ?? who).join(', ') || 'everybody who is signed in' : 'no sign-in needed'),
    ...sortedEntries(call.errors).flatMap(([code, error]) => note(`Error ${note('', code).join('').slice(5)}`, error.when || 'as usual')),
    ...note('Second call', call.second_call), ...note('All or nothing', call.all_or_nothing), ...note('Pages', call.paging),
    ...sortedEntries(model.rules).filter(([, rule]) => rule.calls.includes(name)).flatMap(([id, rule]) => note(`Rule ${id}`, [rule.text, rule.exceptions].filter(Boolean).join(' '))),
    importLine('{ handle }', '@server'), '',
    STUB,
    `export default handle(${quote(name)}, async ({ fail }) => fail('failed'));`,
  ], null);
}

/**
 * One step for each shape after the first. A new optional field or list gets its empty value, any other the `fill` it was added with; the store leaves fields it
 * does not know alone, so a removed field needs nothing. A changed type is the editor's line.
 */
function upgradeSeeds(model: AppModel, out: Map<string, string>): void {
  out.set('shared/upgrades/index.ts', file(['// The app server reads its steps here; the list itself is made by code.', "export { upgrades } from '../generated/upgrades';"], null));
  const empty = Object.fromEntries(sortedEntries(model.things).map(([thing, record]) => [thing,
    Object.fromEntries(sortedEntries(record.fields).filter(([, field]) => field.many || !field.required || field.fill !== undefined).map(([name, field]) => [name, field.fill ?? (field.many ? [] : null)]))]));
  for (let to = 2; to <= shapeVersion(model); to++) {
    out.set(`shared/upgrades/${to}.ts`, file([
      `// Turns the saved data of shape ${to - 1} into shape ${to}. It only adds: what is there stays.`,
      '// By hand: the new form of a field whose type changed.',
      '// Rows of a thing that was removed or renamed are meant to stay behind: say leaves: [\'Thing\'] beside `to`.',
      'type Rows = Record<string, Record<string, unknown>[]>;',
      `const empty: Record<string, Record<string, unknown>> = ${block(empty)};`, '',
      'function up(tables: Rows): void {',
      '  for (const [thing, fields] of Object.entries(empty)) {',
      '    for (const row of tables[thing] ?? []) for (const [name, value] of Object.entries(fields)) row[name] ??= structuredClone(value);',
      '  }', '}', `export default { to: ${to}, up };`,
    ], null));
  }
}

/** shared/generated/upgrades.ts: made again with every shape, so a new step is never forgotten. */
export function upgradesFile(model: AppModel): string {
  const numbers = Array.from({ length: shapeVersion(model) - 1 }, (_, i) => i + 2);
  return file([
    ...numbers.map((n) => importLine(`step${n}`, `../upgrades/${n}`)),
    'export interface Upgrade { to: number; up(rows: Record<string, Record<string, unknown>[]>): void; leaves?: string[] }',
    `export const upgrades: Upgrade[] = [${numbers.map((n) => `step${n}`).join(', ')}];`,
  ]);
}
