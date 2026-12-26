/** Is a file still the stub or stand-in that code wrote? It then holds `export const isStub = true;`. */
import ts from 'typescript';

export function isStub(source: string): boolean {
  if (!source.includes('isStub')) return false;
  const tree = ts.createSourceFile('part.tsx', source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  return tree.statements.some((statement) => ts.isVariableStatement(statement)
    && (statement.modifiers ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    && statement.declarationList.declarations.some((one) => ts.isIdentifier(one.name) && one.name.text === 'isStub' && startsTrue(one.initializer)));
}

function startsTrue(value: ts.Expression | undefined): boolean {
  let inner = value;
  while (inner && (ts.isAsExpression(inner) || ts.isParenthesizedExpression(inner) || ts.isSatisfiesExpression(inner))) inner = inner.expression;
  return inner?.kind === ts.SyntaxKind.TrueKeyword;
}
