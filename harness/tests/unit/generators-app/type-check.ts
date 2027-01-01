/** Type-checks generated files in memory, with small stand-ins for the runtime, the ready pieces and React. */
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import ts from 'typescript';
import type { AppModel } from '../../../src/contracts/index.ts';
import { appOutputs, appSeeds } from '../../../src/generators/app/index.ts';

const ROOT = '/app';
const STAND_INS: Record<string, string> = {
  'env.d.ts': `
declare module '*.css' {}
declare namespace React { type ReactNode = string | number | boolean | null | undefined | object }
declare module 'react' { export type ReactNode = React.ReactNode; export type ComponentType<P> = (p: P) => object | null; export function useState<T>(v: T): [T, (v: T) => void] }
declare namespace JSX { type Element = object; interface ElementChildrenAttribute { children: object } interface IntrinsicAttributes { key?: string } }
declare module '@testing-library/react-native' {
  export function render(e: object): Promise<void>;
  export const fireEvent: { press(e: object): Promise<void> };
  export const screen: { getByTestId(id: string): object; queryByTestId(id: string): object | null; queryByText(text: string): object | null; queryByLabelText(text: string): object | null };
}
declare const jest: { fn(): () => void; mock(name: string, factory: () => object): void; requireActual<T>(name: string): T };
declare function require(name: string): { default: object };
declare function setTimeout(run: () => void, ms: number): void;
declare function expect(value: unknown): { toHaveBeenLastCalledWith(...values: unknown[]): void };
interface TestRun { (name: string, run: () => Promise<void>): void; each(rows: string[]): (name: string, run: (row: string) => Promise<void>) => void }
declare const it: TestRun & { skip: TestRun };
declare function describe(name: string, run: () => void): void;`,
  'frontend/base/index.ts': `
import type { ReactNode } from 'react';
export declare function Screen(p: { testID: string; children: ReactNode }): JSX.Element;
export declare function Column(p: { testID?: string; children?: ReactNode }): JSX.Element;
export declare function Txt(p: { testID?: string; role?: string; heading?: 1; children: ReactNode }): JSX.Element;
export declare function ButtonBase(p: { testID: string; label: string; onPress?: () => void }): JSX.Element;
export declare function Field(p: { testID: string; label: string; value: string; onChange: (text: string) => void }): JSX.Element;
export interface BarPlace { route: string; label: string; active: boolean; testID?: string }
export interface BarProps { places: readonly BarPlace[]; onGo: (route: string) => void; label?: string; className?: string; style?: object }
export declare function Bar(p: BarProps): JSX.Element;`,
  'frontend/base/gallery.ts': `
export declare const readyParts: { name: string; states: string[]; part: object }[];
export declare const Around: () => JSX.Element;`,
  'runtime/shell/index.ts': `
import type { RouteName, RouteValues } from '../../shared/generated/routes';
type Part = () => JSX.Element;
export declare const AppRoot: Part; export declare const MainPlaces: Part; export declare const StartScreen: Part; export declare const NotFoundScreen: Part;
export declare function screenRoute<R extends RouteName>(name: R, screen: (values: RouteValues[R]) => JSX.Element): Part;
export declare function kitGallery(parts: { name: string; states: string[]; part: object }[], around?: Part): Part;`,
  'runtime/app/index.ts': `
import type { RouteName, RouteValues } from '../../shared/generated/routes';
import type { WordKey, WordValues } from '../../shared/generated/words';
type Jump<V> = object extends V ? (values?: V) => void : (values: V) => void;
export declare const go: { [R in RouteName]: Jump<RouteValues[R]> } & { back(): void };
export declare function say<K extends WordKey>(key: K, ...args: K extends keyof WordValues ? [values: WordValues[K]] : []): string;`,
};

export function typeProblems(model: AppModel, more: Record<string, string> = {}): string[] {
  const files = new Map<string, string>();
  const put = (path: string, data: string) => files.set(posix.join(ROOT, path), data);
  for (const [path, data] of [...appOutputs(model), ...appSeeds(model)]) if (typeof data === 'string') put(path, data);
  for (const [path, data] of Object.entries({ ...STAND_INS, ...more })) put(path, data);
  put('runtime/contract.ts', readFileSync(join(import.meta.dirname, '../../../template/runtime/contract.ts'), 'utf8'));
  put('frontend/theme/kinds.ts', readFileSync(join(import.meta.dirname, '../../../template/frontend/theme/kinds.ts'), 'utf8'));

  const options: ts.CompilerOptions = {
    strict: true, noUncheckedIndexedAccess: true, noEmit: true, skipLibCheck: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, resolveJsonModule: true, jsx: ts.JsxEmit.Preserve, types: [], lib: ['lib.es2022.d.ts'],
    paths: { '@kit': ['/app/shared/generated/kit.ts'], '@runtime': ['/app/runtime/app/index.ts'], '@runtime/shell': ['/app/runtime/shell/index.ts'], '@generated/*': ['/app/shared/generated/*'] },
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile, directoryExists } = host;
  const folders = new Set([...files.keys()].flatMap((path) => path.split('/').map((_part, i, all) => all.slice(0, i).join('/'))));
  host.fileExists = (path) => files.has(path) || fileExists(path);
  host.readFile = (path) => files.get(path) ?? readFile(path);
  host.directoryExists = (path) => folders.has(path) || (directoryExists?.(path) ?? false);
  host.getSourceFile = (path, target, ...rest) => {
    const text = files.get(path);
    return text === undefined ? getSourceFile(path, target, ...rest) : ts.createSourceFile(path, text, target, true);
  };
  const program = ts.createProgram([...files.keys()].filter((path) => /\.tsx?$/.test(path)), options, host);
  return ts.getPreEmitDiagnostics(program).map((one) => {
    const line = one.file && one.start !== undefined ? one.file.getLineAndCharacterOfPosition(one.start).line + 1 : 0;
    return `${one.file?.fileName ?? ''}:${line} ${ts.flattenDiagnosticMessageText(one.messageText, ' ')}`;
  });
}
