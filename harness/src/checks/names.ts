/** Which names does a file export? Follows `export * from`. Used for "does this imported name exist?" and for narrow fingerprints. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { openSource } from './source.ts';
import type { Resolver } from './resolve.ts';

/** name -> the file that really declares it; `open` when a library is re-exported, so any name may exist */
export interface Exports { names: Map<string, string>; open: boolean; onlyPassesOn: boolean }

/** kept for one run: a resolver is made fresh for each check, so nothing here grows old */
const kept = new WeakMap<Resolver, Map<string, Exports>>();

export function exportsOf(appDir: string, path: string, resolver: Resolver): Exports {
  const known = kept.get(resolver) ?? new Map<string, Exports>();
  kept.set(resolver, known);
  const found = known.get(path) ?? readExports(appDir, path, resolver, new Set());
  known.set(path, found);
  return found;
}

function readExports(appDir: string, path: string, resolver: Resolver, seen: Set<string>): Exports {
  const out: Exports = { names: new Map(), open: false, onlyPassesOn: true };
  if (seen.has(path) || !/\.[jt]sx?$/.test(path)) return { ...out, open: !/\.[jt]sx?$/.test(path) };
  seen.add(path);
  const file = openSource(path, readFileSync(join(appDir, path), 'utf8'));
  const deeper = (module: string) => {
    const target = resolver.resolve(path, module);
    return target && target !== 'library' ? { target, found: readExports(appDir, target, resolver, seen) } : null;
  };
  for (const s of file.sf.statements) {
    if (ts.isExportDeclaration(s)) {
      const module = s.moduleSpecifier && ts.isStringLiteral(s.moduleSpecifier) ? s.moduleSpecifier.text : null;
      const from = module ? deeper(module) : null;
      if (!s.exportClause) {
        if (!from) out.open = true;
        else { from.found.names.forEach((where, name) => name !== 'default' && out.names.set(name, where)); out.open ||= from.found.open; }
      } else if (ts.isNamespaceExport(s.exportClause)) out.names.set(s.exportClause.name.text, from?.target ?? path);
      else for (const e of s.exportClause.elements) out.names.set(e.name.text, from?.found.names.get((e.propertyName ?? e.name).text) ?? from?.target ?? path);
      if (!module) out.onlyPassesOn = false;
      continue;
    }
    if (ts.isImportDeclaration(s)) continue;
    out.onlyPassesOn = false;
    if (ts.isExportAssignment(s)) { out.names.set('default', path); continue; }
    const words = ts.canHaveModifiers(s) ? ts.getModifiers(s) ?? [] : [];
    if (!words.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (words.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) out.names.set('default', path);
    else if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) addNames(d.name, path, out.names);
    else if ('name' in s && s.name && ts.isIdentifier(s.name as ts.Node)) out.names.set((s.name as ts.Identifier).text, path);
  }
  return out;
}
function addNames(name: ts.BindingName, path: string, into: Map<string, string>): void {
  if (ts.isIdentifier(name)) into.set(name.text, path);
  else for (const e of name.elements) if (ts.isBindingElement(e)) addNames(e.name, path, into);
}
