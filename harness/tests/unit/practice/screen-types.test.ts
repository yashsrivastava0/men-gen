/** The practice screens as the type checker sees them: a choice made on one page and handed to the next keeps its values. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { kindOf } from '../../../src/compose/practice/screen-inputs.ts';
import { screenFile } from '../../../src/compose/practice/screen.ts';
import { ScreenScope } from '../../../src/compose/practice/screen-values.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { routesFile } from '../../../src/generators/app/routes.ts';
import { bookSchema } from '../../../src/intake/book-schema.ts';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { referenceModel } from '../checks/model.ts';
import { typeProblems } from '../generators-app/type-check.ts';

const COFFEE = join(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book/records.json');
const PLANTS = join(import.meta.dirname, '../../../../docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book/records.json');
const converted = (book: string): AppModel => convertBook(bookSchema.parse(JSON.parse(readFileSync(book, 'utf8'))), { bookHash: 'x', answers: { country: 'IN', currency: 'INR' }, assets: {} }).model;

const loose = (names: string[]): string => names.map((n) => `export declare const ${n}: any;`).join('\n');
const AROUND = {
  'frontend/base/index.ts': `import type { ReactNode } from 'react';\n${loose(['Screen', 'Column', 'Txt', 'ButtonBase', 'Field', 'LongField', 'NumberField', 'Stepper', 'Switch', 'DateField', 'TimeField', 'Picker', 'Appear', 'Bar'])}
export interface BarProps { places: readonly object[]; onGo: (route: string) => void }
export declare function Choice(p: { testID?: string; label: string; options: readonly { value: string; label: string }[]; value: readonly string[]; onChange: (next: string[]) => void }): JSX.Element;`,
  'runtime/app/index.ts': `
import type { RouteName, RouteValues } from '../../shared/generated/routes';
type Jump<V> = object extends V ? (values?: V) => void : (values: V) => void;
export declare const go: { [R in RouteName]: Jump<RouteValues[R]> } & { back(): void };
${loose(['announce', 'format', 'say', 'server', 'tid', 'useAction', 'useCall', 'useShared', 'useInternet', 'useToday', 'useStandInMode'])}`,
  'shared/generated/calls.ts': 'export type CallTypes = any;',
  'env.d.ts': `declare namespace React { type ReactNode = string | number | boolean | null | undefined | object }
declare module 'react' { export type ReactNode = React.ReactNode; export function useState<T>(v: T): [T, (v: T | ((old: T) => T)) => void] }
declare namespace JSX { type Element = object; interface ElementChildrenAttribute { children: object } interface IntrinsicAttributes { key?: string } }`,
};

/** What the type checker says of every practice screen of this app. */
function problems(model: AppModel): string[] {
  const screens = Object.fromEntries(Object.values(model.screens).map((s) => [`frontend/screens/${s.id}/Screen.tsx`, screenFile(model, s).content]));
  return typeProblems(model, { ...AROUND, ...screens })
    // a stand-in without a type gives the functions it is handed none either
    .filter((line) => line.startsWith('/app/frontend/screens/') && !line.includes("implicitly has an 'any' type"));
}

/** The first page asks for a size, the second only hands it on, the third sends it to its call. */
function handed(required: boolean): AppModel {
  const model = structuredClone(referenceModel());
  const [first, second, third] = ['SCR-001', 'SCR-002', 'SCR-003'].map((id) => model.screens[id]!);
  const input = Object.values(model.screens).flatMap((s) => Object.values(s.inputs))[0]!;
  const need = { ...third!.needs[0]!, name: 'size', type: 'choice' as const, required };
  first!.inputs = { 'SCR-001.size': { ...input, type: 'choice', required, starts_as: '', limits: '' } };
  first!.order.inputs = ['SCR-001.size'];
  const go = (from: typeof first, to: string, source: string) => {
    const [name] = Object.keys(from!.actions);
    from!.actions[name!] = { ...from!.actions[name!]!, call: '', sends: {}, leads_to: to, hands_over: { size: source } };
  };
  go(first, 'SCR-002', 'typed.size');
  go(second, 'SCR-003', 'route.size');
  second!.needs = [need];
  third!.needs = [need];
  const order = Object.values(third!.actions).find((a) => model.calls[a.call]?.writes)!;
  order.sends['size'] = 'route.size';
  model.calls[order.call]!.in['size'] = { ...Object.values(model.calls[order.call]!.in)[0]!, type: 'choice', choices: ['small', 'large'], required: true };
  return model;
}

describe('the practice screens under the type checker', () => {
  it('the reference app, the six coffee screens and the ten of the plant shop have no mistake in them', () => {
    expect(problems(referenceModel())).toEqual([]);
    expect(problems(converted(COFFEE))).toEqual([]);
    expect(problems(converted(PLANTS))).toEqual([]);
  });

  it.each([true, false])('a choice goes from page to page with its own values (needed: %s)', (required) => {
    const model = handed(required);
    expect(routesFile(model).match(/size\??: "small" \| "large"/g)).toHaveLength(2);
    const text = screenFile(model, model.screens['SCR-001']!).content;
    expect(text).toContain(required ? "size: form.size || 'small'" : 'size: form.size || undefined');
    expect(problems(model)).toEqual([]);
  });

  it('a choice that may stay open starts open, and one that must be made on its first value', () => {
    const start = (required: boolean) => {
      const model = handed(required);
      const s = model.screens['SCR-001']!;
      return kindOf(model, s, new ScreenScope(model, s), 'size', Object.values(s.inputs)[0]!).empty;
    };
    expect(start(true)).toContain("'small'");
    expect(start(false)).toContain("''");
  });
});
