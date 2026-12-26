/** Refuses a shared change that takes something away while screens are being built (design 4.11, step 7). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript';
import type { AppModel, Problem } from '../../contracts/index.ts';

/** Exported names with a short signature, read from the syntax tree. */
export function exportsOf(file: string, source: string): Map<string, string> {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = new Map<string, string>();
  const short = (node: ts.Node) => node.getText(tree).split('{')[0]!.replace(/\s+/g, ' ').trim().slice(0, 200);
  for (const node of tree.statements) {
    if (ts.isExportAssignment(node)) found.set('default', short(node));
    else if (ts.isExportDeclaration(node)) {
      if (node.exportClause && ts.isNamedExports(node.exportClause)) for (const e of node.exportClause.elements) found.set(e.name.text, short(node));
      else found.set(`* from ${node.moduleSpecifier?.getText(tree) ?? ''}`, short(node));
    } else {
      const marks = ts.canHaveModifiers(node) ? (ts.getModifiers(node) ?? []) : [];
      if (!marks.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
      if (marks.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) found.set('default', short(node));
      else if (ts.isVariableStatement(node)) for (const d of node.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) found.set(d.name.text, short(node));
        else for (const e of d.name.elements) if (ts.isBindingElement(e)) found.set(e.name.getText(tree), short(node));
      } else if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isEnumDeclaration(node)) && node.name) found.set(node.name.text, short(node));
    }
  }
  return found;
}

const KINDS = ['screens', 'things', 'calls', 'shared', 'rules', 'messages', 'components', 'journeys', 'assets'] as const;

export function modelIds(model: AppModel): Set<string> {
  const ids = new Set<string>();
  for (const kind of KINDS) for (const id of Object.keys(model[kind])) ids.add(`${kind} ${id}`);
  for (const [name, thing] of Object.entries(model.things)) for (const f of Object.keys(thing.fields)) ids.add(`field ${name}.${f}`);
  for (const [name, call] of Object.entries(model.calls)) {
    for (const f of Object.keys(call.in)) ids.add(`input ${name}.${f}`);
    for (const f of Object.keys(call.out)) ids.add(`output ${name}.${f}`);
  }
  for (const [id, s] of Object.entries(model.screens)) for (const p of [...Object.keys(s.parts), ...Object.keys(s.inputs), ...Object.keys(s.actions)]) ids.add(`element ${id}.${p}`);
  for (const words of Object.values(model.words)) for (const key of Object.keys(words)) ids.add(`word ${key}`);
  for (const row of model.demo.rows) ids.add(`demo set ${row.thing}.${row.set}`);
  return ids;
}

export interface GuardInput { beforeDir: string; afterDir: string; files: string[]; before?: AppModel; after?: AppModel }

export async function guardSharedChange(o: GuardInput): Promise<Problem[]> {
  const problems: Problem[] = [];
  for (const file of o.files) {
    if (!/\.tsx?$/.test(file) || !/^(frontend\/(kit|theme)|shared)\//.test(file)) continue;
    const old = await readFile(join(o.beforeDir, file), 'utf8').catch(() => null);
    if (old === null) continue;
    const now = await readFile(join(o.afterDir, file), 'utf8').catch(() => '');
    const left = exportsOf(file, now);
    for (const name of exportsOf(file, old).keys()) {
      if (!left.has(name)) problems.push({ check: 'shared-guard', file, line: null, symbol: name, message: `error refused: the export ${name} of ${file} was removed or renamed while screens are being built. Keep it, and add the new one beside it.` });
    }
  }
  if (o.before && o.after) {
    const left = modelIds(o.after);
    for (const id of modelIds(o.before)) {
      if (!left.has(id)) problems.push({ check: 'shared-guard', file: null, line: null, symbol: id, message: `error refused: the ${id} was removed or renamed while screens are being built. Keep it, and add the new one beside it.` });
    }
  }
  return problems;
}
