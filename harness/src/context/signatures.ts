/** What a file exports, without the bodies, read by the TypeScript compiler: how workers learn the kit that was written. */
import ts from 'typescript';

const LITERAL = 120;

export function signatures(name: string, text: string): string[] {
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const start = (node: ts.Node) => node.getStart(source);
  const until = (node: ts.Node, end: number) => text.slice(start(node), end).trimEnd();
  const docs = (node: ts.Node) => (ts.getLeadingCommentRanges(text, node.getFullStart()) ?? [])
    .filter((r) => text.startsWith('/**', r.pos)).map((r) => text.slice(r.pos, r.end));
  const exported = (node: ts.Node) => ts.canHaveModifiers(node) && (ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false);

  /** `const X = (props: P) =>` for a component written as a value, also inside memo() or forwardRef() */
  const value = (statement: ts.VariableStatement, one: ts.VariableDeclaration): string => {
    let body = one.initializer;
    while (body && ts.isCallExpression(body)) body = body.arguments[0];
    if (body && (ts.isArrowFunction(body) || ts.isFunctionExpression(body))) return until(statement, start(body.body));
    const whole = until(statement, one.end);
    return whole.length <= LITERAL ? whole : `export const ${one.name.getText(source)}${one.type ? `: ${one.type.getText(source)}` : ''}`;
  };

  /** the kit's `examples` are what the gallery draws: nothing a screen uses */
  const gallery = (node: ts.Node) => ts.isVariableStatement(node) && node.declarationList.declarations.every((one) => one.name.getText(source) === 'examples');

  const out: string[] = [];
  for (const node of source.statements) {
    const found: string[] = [];
    if (ts.isExportDeclaration(node)) found.push(until(node, node.end));
    else if (!exported(node) || gallery(node)) continue;
    else if (ts.isFunctionDeclaration(node)) found.push(node.body ? until(node, start(node.body)) : until(node, node.end));
    else if (ts.isVariableStatement(node)) found.push(...node.declarationList.declarations.map((one) => value(node, one)));
    else found.push(until(node, node.end)); // interface, type, enum, class
    out.push(...docs(node), ...found);
  }
  return out;
}
