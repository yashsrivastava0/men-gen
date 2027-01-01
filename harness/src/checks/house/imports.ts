/** HR-03, HR-20, HR-23 (screens), HR-24, HR-30, HR-31: what each folder may import (design 3.2). */
import ts from 'typescript';
import type { Problem } from '../../contracts/index.ts';
import { kindOf } from '../deps.ts';
import type { SourceView } from '../source.ts';
import { walk } from '../source.ts';
import { at, type HouseRule, type RuleContext } from './rule.ts';

interface Import { module: string; names: string[]; node: ts.Node; typeOnly: boolean }

export function importsOf(file: SourceView): Import[] {
  const found: Import[] = [];
  walk(file.sf, (n) => {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) {
      const clause = ts.isImportDeclaration(n) ? n.importClause : undefined;
      const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : [];
      const values = named.filter((e) => !e.isTypeOnly);
      const names = [...(clause?.name ? ['default'] : []), ...(clause?.namedBindings && ts.isNamespaceImport(clause.namedBindings) ? ['*'] : []), ...values.map((e) => (e.propertyName ?? e.name).text)];
      const wholeType = ts.isImportDeclaration(n) ? clause?.phaseModifier === ts.SyntaxKind.TypeKeyword : n.isTypeOnly;
      found.push({ module: n.moduleSpecifier.text, names, node: n, typeOnly: wholeType || (named.length > 0 && names.length === 0) });
    } else if (ts.isCallExpression(n) && n.arguments[0] && ts.isStringLiteral(n.arguments[0]) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require' && file.isGlobal(n.expression)))) {
      found.push({ module: n.arguments[0].text, names: ['*'], node: n, typeOnly: false });
    }
  });
  return found;
}

const VIEW_PARTS = /^(View|Text|Pressable|Button|TextInput|ScrollView|FlatList|SectionList|Image|ImageBackground|Modal|SafeAreaView|Switch|Touchable\w*)$/;
const DEAD_ON_WEB = /^(Alert|Share|Linking|ToastAndroid|ActionSheetIOS|BackHandler|Vibration|PermissionsAndroid)$/;
const EFFECTS = /^(expo-blur|expo-glass-effect|expo-mesh-gradient|expo-linear-gradient|@shopify\/react-native-skia)/;
const MOVERS = /^(react-native-reanimated|moti|lottie-react-native)/;
const STORAGE = /^(node:|fs$|fs\/|path$|child_process$|pg$|drizzle-orm|@electric-sql\/|expo-sqlite|expo-secure-store|expo-file-system|@react-native-async-storage)/;

/** a relative or aliased import as a path inside the app; '' for a library */
export function appTarget(from: string, module: string): string {
  if (module.startsWith('.')) {
    const parts = from.split('/').slice(0, -1);
    for (const step of module.split('/')) step === '..' ? parts.pop() : step !== '.' && parts.push(step);
    return parts.join('/');
  }
  const alias: [RegExp, string][] = [[/^@generated/, 'shared/generated'], [/^@rules/, 'shared/rules'], [/^@theme/, 'frontend/theme'], [/^@kit/, 'shared/generated/kit'], [/^@demo/, 'shared/demo'], [/^@runtime\/shell/, 'runtime/shell'], [/^@runtime/, 'runtime/app'], [/^@server/, 'runtime/server']];
  const hit = alias.find(([p]) => p.test(module));
  return hit ? module.replace(hit[0], hit[1]) : '';
}

export function refusedImport(path: string, i: Import): string | null {
  const kind = kindOf(path);
  const target = appTarget(path, i.module);
  const own = path.split('/').slice(0, 3).join('/');
  if (/^@runtime\/|^runtime\//.test(i.module) || (target.startsWith('runtime/') && i.module.startsWith('.') && kind !== 'test')) return `"${i.module}" is inside the runtime. Import from "@runtime"${kind === 'call' ? ' or "@server"' : ''}.`;
  if (target.startsWith('runtime/testing')) return `"${i.module}" is for tests only. Remove it.`;
  if (kind === 'screen') {
    if (target.startsWith('frontend/screens/') && !`${target}/`.startsWith(`${own}/`)) return `"${i.module}" is another screen's folder. Build the part in your own folder, or ask for a shared one with request.`;
    if (/^shared\/(calls|demo)/.test(target)) return `"${i.module}" is ${target.startsWith('shared/calls') ? 'a call handler. Ask with server.<call> from "@runtime"' : 'demo data. Show what the call answers'}.`;
    if (/^shared\/generated\/(server|demo)/.test(target)) return `"${i.module}" is for the server. Use "@runtime".`;
    if (target.startsWith('runtime/server') || target.startsWith('backend')) return `"${i.module}" is for call handlers. Use server.<call> from "@runtime".`;
    if (target) return null;
    if (i.module === 'react-native') {
      const bad = i.names.filter((n) => VIEW_PARTS.test(n) || n === '*');
      return bad.length && !i.typeOnly ? `${bad.join(', ')} from react-native may not be used in a screen. Use the layout and press parts of "@kit".` : null;
    }
    if (i.typeOnly || /^(react|react\/.*|react-hook-form|@hookform\/resolvers.*|zod)$/.test(i.module)) return null;
    if (EFFECTS.test(i.module) || MOVERS.test(i.module)) return null; // named by HR-24 and HR-23
    return `A screen may not import "${i.module}". Use "@kit" and "@runtime"${i.module === 'expo-router' ? ' (go.<screen>)' : ''}; for something missing, use request.`;
  }
  if (kind === 'kit') {
    if (/^(frontend\/screens|shared\/(calls|demo)|runtime\/server|backend)/.test(target)) return `A kit part may not import "${i.module}". Take the value as a prop.`;
    if (/^(expo-router|zustand|@tanstack\/|@react-navigation\/)/.test(i.module)) return `A kit part may not import "${i.module}". Take a handler as a prop.`;
  }
  if (kind === 'call' && !i.typeOnly) {
    if (/^(frontend|runtime\/app)/.test(target) || /^(react|react-native|expo)/.test(i.module)) return `A call handler may not import "${i.module}". It has only "@server", "@rules" and "@generated".`;
  }
  return null;
}

/** a library the owner added by settings, or a file of it; the lint of the template reads the same list */
const ofOwner = (i: Import, ctx: RuleContext): boolean => (ctx.libraries ?? []).some((name) => i.module === name || i.module.startsWith(`${name}/`));

const each = (file: SourceView, id: string, test: (i: Import) => string | null): Problem[] =>
  importsOf(file).flatMap((i) => {
    const why = test(i);
    return why ? [at(file, id, i.node, why)] : [];
  });

export const importRules: HouseRule[] = [
  { id: 'HR-03', covers: ['screen', 'kit', 'call'], what: 'an import this folder may not have', find: (f, ctx) => each(f, 'HR-03', (i) => (ofOwner(i, ctx) ? null : refusedImport(f.path, i))) },
  {
    id: 'HR-20', covers: ['screen', 'kit'], what: 'phone parts that do nothing on the web',
    find: (f) => each(f, 'HR-20', (i) => {
      const bad = i.module === 'react-native' && !i.typeOnly ? i.names.filter((n) => DEAD_ON_WEB.test(n)) : [];
      return bad.length ? `${bad.join(', ')} does nothing or something else on the web. Use ask() or phone.<ability> from "@runtime".` : null;
    }),
  },
  { id: 'HR-24', covers: ['screen', 'kit'], what: 'an effect without a fallback', find: (f, ctx) => each(f, 'HR-24', (i) => (EFFECTS.test(i.module) && !i.typeOnly && !ofOwner(i, ctx) ? `"${i.module}" has no fallback here. Use GradientSurface or GlassSurface of "@kit", which have one.` : null)) },
  {
    id: 'HR-30', covers: ['call'], what: 'storage outside the store contract',
    find: (f) => each(f, 'HR-30', (i) => (STORAGE.test(i.module) || /^runtime\/server\/./.test(appTarget(f.path, i.module)) ? `A call may not reach "${i.module}". Read and write through tx.` : null)),
  },
  {
    id: 'HR-31', covers: ['rule'], what: 'a rule that is not pure',
    find: (f) => [
      ...each(f, 'HR-31', (i) => (!i.typeOnly && (STORAGE.test(i.module) || /^(runtime|frontend|shared\/calls|shared\/demo|backend)/.test(appTarget(f.path, i.module)) || /^(react|react-native|expo)/.test(i.module)) ? `A rule is a pure function: it may not import "${i.module}". Take the value as an argument.` : null)),
      ...f.sf.statements.filter((s) => ts.isVariableStatement(s) && !(s.declarationList.flags & ts.NodeFlags.Const)).map((s) => at(f, 'HR-31', s, 'A rule keeps nothing between calls. Use const, or take the value as an argument.')),
    ],
  },
];
