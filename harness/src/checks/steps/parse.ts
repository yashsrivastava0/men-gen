/** Step 2, parse (HR-02): does the file parse, and does each import and imported name exist? */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript';
import type { Problem } from '../../contracts/index.ts';
import { isCode, problem } from '../deps.ts';
import { importsOf } from '../house/imports.ts';
import { nearest } from '../house/words.ts';
import { exportsOf } from '../names.ts';
import type { Resolver } from '../resolve.ts';
import { openSource } from '../source.ts';

export async function parseFile(appDir: string, path: string, resolver: Resolver): Promise<Problem[]> {
  const text = await readFile(join(appDir, path), 'utf8');
  if (path.endsWith('.json')) {
    try { JSON.parse(text); return []; } catch (e) { return [problem('parse', path, null, `This is not valid JSON: ${(e as Error).message}. Correct it.`)]; }
  }
  if (!isCode(path)) return [];
  const file = openSource(path, text);
  if (file.parseErrors.length) return file.parseErrors.slice(0, 3).map((e) => problem('parse', path, e.line, `${e.message} Correct the syntax.`));
  const out: Problem[] = [];
  for (const i of importsOf(file)) {
    const target = resolver.resolve(path, i.module);
    const more = { symbol: i.module };
    if (target === null) { out.push(problem('HR-02', path, file.line(i.node), `"${i.module}" does not exist. ${/^[.@](?!\w+\/)|^\./.test(i.module) ? 'Check the path.' : 'Use a library of the template, or ask with request.'}`, more)); continue; }
    if (target === 'library' || !/\.[jt]sx?$/.test(target)) continue;
    const has = exportsOf(appDir, target, resolver);
    if (has.open) continue;
    const named = ts.isImportDeclaration(i.node) && i.node.importClause?.namedBindings && ts.isNamedImports(i.node.importClause.namedBindings) ? i.node.importClause.namedBindings.elements.map((e) => (e.propertyName ?? e.name).text) : [];
    for (const name of [...named, ...i.names.filter((n) => n === 'default')]) if (!has.names.has(name)) out.push(problem('HR-02', path, file.line(i.node), `"${i.module}" has no "${name}".${nearest(name, [...has.names.keys()])}`, { symbol: name }));
  }
  return out;
}
