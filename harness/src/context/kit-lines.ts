/** The written kit as a screen worker uses it: one tag with its props for each part, then the part's own words (design 6.2). */
import ts from 'typescript';
import { signatures } from './signatures.ts';
import { oneLine } from './text.ts';

const STUB = /^export const isStub = true;/m;

/** `<ClassRow title: string  detail?: string  tone?: 'calm' | 'loud'>  One class in a list.` A stub made by code says nothing. */
export function kitLines(name: string, text: string): string[] {
  if (STUB.test(text)) return [];
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const types = new Map<string, ts.TypeNode | ts.InterfaceDeclaration>();
  for (const node of source.statements) {
    if (ts.isInterfaceDeclaration(node)) types.set(node.name.text, node);
    if (ts.isTypeAliasDeclaration(node)) types.set(node.name.text, node.type);
  }
  /** a short choice ('calm' | 'loud') stands where it is used; any other type keeps its name */
  const written = (type: ts.TypeNode | undefined): string => {
    if (!type) return 'unknown';
    const named = ts.isTypeReferenceNode(type) && !type.typeArguments ? types.get(type.typeName.getText(source)) : undefined;
    return oneLine(named && !ts.isInterfaceDeclaration(named) ? named.getText(source).replace(/^\|\s*/, '') : type.getText(source));
  };
  const docOf = (node: ts.Node): string => (ts.getLeadingCommentRanges(text, node.getFullStart()) ?? [])
    .filter((r) => text.startsWith('/**', r.pos)).map((r) => oneLine(text.slice(r.pos + 3, r.end - 2).replace(/^\s*\*/gm, ''))).at(-1) ?? '';
  interface Props { shown: string[]; docs: string[] }
  const propsOf = (type: ts.TypeNode | ts.InterfaceDeclaration | undefined): Props | null => {
    if (!type) return { shown: [], docs: [] };
    if (ts.isTypeReferenceNode(type)) {
      const found = types.get(type.typeName.getText(source));
      return found ? propsOf(found) : { shown: [`…${oneLine(type.getText(source))}`], docs: [] };
    }
    if (ts.isIntersectionTypeNode(type)) {
      const all = type.types.map(propsOf);
      return all.every((x) => x !== null) ? { shown: all.flatMap((x) => x!.shown), docs: all.flatMap((x) => x!.docs) } : null;
    }
    if (!ts.isInterfaceDeclaration(type) && !ts.isTypeLiteralNode(type)) return null;
    const out: Props = { shown: [], docs: [] };
    for (const member of type.members) {
      if (!member.name) return null;
      const prop = member.name.getText(source);
      const given = ts.isPropertySignature(member) ? written(member.type) : ts.isMethodSignature(member) ? oneLine(text.slice(member.name.end, member.end)).replace(/;$/, '') : null;
      if (given === null) return null;
      out.shown.push(`${prop}${member.questionToken ? '?' : ''}: ${given}`);
      const doc = docOf(member);
      if (doc) out.docs.push(`${prop}: ${doc}`);
    }
    for (const base of ts.isInterfaceDeclaration(type) ? type.heritageClauses?.flatMap((h) => [...h.types]) ?? [] : []) {
      const found = types.get(base.expression.getText(source));
      const more = found && !base.typeArguments ? propsOf(found) : { shown: [`…${oneLine(base.getText(source))}`], docs: [] };
      if (!more) return null;
      out.shown.push(...more.shown); out.docs.push(...more.docs);
    }
    return out;
  };

  const done = new Set<string>();
  const out: string[] = [];
  const add = (tag: string, props: ts.ParameterDeclaration | undefined, node: ts.Node): void => {
    const found = propsOf(props?.type);
    if (!found || (props && !props.type)) return;
    done.add(tag);
    const doc = docOf(node);
    // what stands in a list a prop takes (`options: readonly Option[]`): without its fields each screen opened the file
    const inside = [...types].filter(([name, type]) => ts.isInterfaceDeclaration(type) && found.shown.some((line) => new RegExp(`: .*\\b${name}\\b`).test(line)))
      .flatMap(([name, type]) => { const fields = propsOf(type); return fields ? [`   ${name}: { ${fields.shown.join('; ')} }`] : []; });
    out.push(`<${[tag, ...found.shown].join('  ')}>${doc ? `   ${doc}` : ''}`, ...inside, ...found.docs.map((d) => `   ${d}`));
  };
  for (const node of source.statements) {
    const exported = ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) continue;
    if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text)) add(node.name.text, node.parameters[0], node);
    if (!ts.isVariableStatement(node)) continue;
    for (const one of node.declarationList.declarations) {
      let body = one.initializer;
      while (body && ts.isCallExpression(body)) body = body.arguments[0];
      if (/^[A-Z]/.test(one.name.getText(source)) && body && (ts.isArrowFunction(body) || ts.isFunctionExpression(body))) add(one.name.getText(source), body.parameters[0], node);
    }
  }
  // no tag found in a form this can read: the plain signatures, so that nothing a screen needs is left unsaid
  return done.size ? out : signatures(name, text);
}
