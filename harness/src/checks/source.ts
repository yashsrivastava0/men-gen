/** One source file as a syntax tree, with the answer to "where does this name come from?" (import, local or global). */
import ts from 'typescript';
import { sha256 } from '../core/index.ts';

export interface SourceView {
  path: string;
  text: string;
  sf: ts.SourceFile;
  parseErrors: { line: number; message: string }[];
  line(node: ts.Node | number): number;
  /** the enclosing function or component: the stable name of a place in a fault */
  symbol(node: ts.Node): string | null;
  /** null when the name is not imported */
  importOf(id: ts.Node): { module: string; name: string } | null;
  /** true when nothing in the file declares the name */
  isGlobal(id: ts.Identifier): boolean;
  comments(): { text: string; pos: number }[];
}

const cache = new Map<string, SourceView>();
const CACHE_MAX = 600;

export function openSource(path: string, text: string): SourceView {
  const key = `${path}\0${sha256(text)}`;
  const known = cache.get(key);
  if (known) return known;
  const view = parse(path, text);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, view);
  return view;
}

function parse(path: string, text: string): SourceView {
  const name = `/${path}`;
  const kind = path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(name, text, ts.ScriptTarget.ESNext, true, kind);
  // A program of this one file: enough to tell an imported name, a local one and a global one apart.
  let checker: ts.TypeChecker | null = null;
  const names = (): ts.TypeChecker => {
    if (checker) return checker;
    const host: ts.CompilerHost = {
      getSourceFile: (f) => (f === name ? sf : undefined), getDefaultLibFileName: () => '', writeFile: () => undefined,
      getCurrentDirectory: () => '/', getCanonicalFileName: (f) => f, useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n', fileExists: (f) => f === name, readFile: () => undefined,
    };
    const program = ts.createProgram([name], { noLib: true, noResolve: true, allowJs: true, jsx: ts.JsxEmit.Preserve, types: [] }, host);
    checker = program.getTypeChecker();
    return checker;
  };
  const declarations = (id: ts.Node): ts.Declaration[] => {
    const shorthand = id.parent && ts.isShorthandPropertyAssignment(id.parent) ? names().getShorthandAssignmentValueSymbol(id.parent) : undefined;
    return (shorthand ?? names().getSymbolAtLocation(id))?.declarations ?? [];
  };
  const line = (at: ts.Node | number) => sf.getLineAndCharacterOfPosition(typeof at === 'number' ? at : at.getStart(sf)).line + 1;
  const parsed = (sf as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ?? [];
  return {
    path, text, sf, line,
    parseErrors: parsed.map((d) => ({ line: line(d.start ?? 0), message: ts.flattenDiagnosticMessageText(d.messageText, ' ') })),
    symbol: enclosingName,
    importOf(id) {
      if (!ts.isIdentifier(id)) return null;
      for (const d of declarations(id)) {
        if (ts.isImportSpecifier(d)) return { module: moduleOf(d), name: (d.propertyName ?? d.name).text };
        if (ts.isImportClause(d)) return { module: moduleOf(d), name: 'default' };
        if (ts.isNamespaceImport(d)) return { module: moduleOf(d), name: '*' };
      }
      return null;
    },
    isGlobal: (id) => declarations(id).length === 0,
    comments: () => commentsOf(sf, text),
  };
}

function moduleOf(node: ts.Node): string {
  let at: ts.Node = node;
  while (!ts.isImportDeclaration(at)) at = at.parent;
  return ts.isStringLiteral(at.moduleSpecifier) ? at.moduleSpecifier.text : '';
}

export function enclosingName(node: ts.Node): string | null {
  for (let at: ts.Node | undefined = node; at; at = at.parent) {
    if ((ts.isFunctionDeclaration(at) || ts.isMethodDeclaration(at) || ts.isClassDeclaration(at)) && at.name) return at.name.getText();
    if ((ts.isArrowFunction(at) || ts.isFunctionExpression(at)) && at.parent) {
      if (ts.isVariableDeclaration(at.parent) && ts.isIdentifier(at.parent.name)) return at.parent.name.text;
      if (ts.isPropertyAssignment(at.parent)) return at.parent.name.getText();
    }
  }
  return null;
}

function commentsOf(sf: ts.SourceFile, text: string): { text: string; pos: number }[] {
  const found = new Map<number, string>();
  const take = (ranges: ts.CommentRange[] | undefined) => ranges?.forEach((r) => found.set(r.pos, text.slice(r.pos, r.end)));
  const visit = (node: ts.Node) => {
    if (node.kind !== ts.SyntaxKind.JsxText && node.getChildCount(sf) === 0) {
      take(ts.getLeadingCommentRanges(text, node.pos));
      const inJsxText = node.parent && (ts.isJsxOpeningElement(node.parent) || ts.isJsxClosingElement(node.parent) || ts.isJsxSelfClosingElement(node.parent)) && node.kind === ts.SyntaxKind.GreaterThanToken;
      if (!inJsxText && !(node.kind === ts.SyntaxKind.CloseBraceToken && ts.isJsxExpression(node.parent))) take(ts.getTrailingCommentRanges(text, node.end));
    }
    node.getChildren(sf).forEach(visit);
  };
  visit(sf);
  return [...found].sort((a, b) => a[0] - b[0]).map(([pos, t]) => ({ pos, text: t }));
}

// ---------------------------------------------------------------- walking

export function walk(node: ts.Node, visit: (n: ts.Node) => void | 'stop'): void {
  if (visit(node) === 'stop') return;
  ts.forEachChild(node, (c) => walk(c, visit));
}

/** `a.b.c` as text, '' for anything else */
export function dotted(node: ts.Node): string {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) {
    const left = dotted(node.expression);
    return left ? `${left}.${node.name.text}` : '';
  }
  return '';
}

/** the first name of `a.b.c` */
export function headOf(node: ts.Node): ts.Identifier | null {
  let at = node;
  while (ts.isPropertyAccessExpression(at) || ts.isCallExpression(at) || ts.isNonNullExpression(at)) at = at.expression;
  return ts.isIdentifier(at) ? at : null;
}

export const isStringy = (n: ts.Node): n is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n);

/** A name used as a value: not a property name, a type, or a declaration. */
export function isValueUse(id: ts.Identifier): boolean {
  const p = id.parent;
  if (ts.isPropertyAccessExpression(p) && p.name === id) return false;
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isEnumMember(p) || ts.isJsxAttribute(p) || ts.isBindingElement(p)) && (p as { name?: ts.Node }).name === id) return false;
  if (ts.isBindingElement(p) && p.propertyName === id) return false;
  if (ts.isImportSpecifier(p) || ts.isExportSpecifier(p) || ts.isImportClause(p)) return false;
  for (let at: ts.Node = p; at; at = at.parent) {
    if (ts.isTypeNode(at) && !ts.isExpressionWithTypeArguments(at)) return false;
    if (ts.isExpression(at) || ts.isStatement(at)) break;
  }
  return !(ts.isVariableDeclaration(p) && p.name === id) && !(ts.isParameter(p) && p.name === id) && !(ts.isFunctionDeclaration(p) && p.name === id);
}

/** The strings an expression can end up as: both sides of `? :`, `||`, `&&`, `??` and the text parts of a template. */
export function possibleTexts(node: ts.Node): { text: string; node: ts.Node; whole: boolean }[] {
  if (isStringy(node)) return [{ text: node.text, node, whole: true }];
  if (ts.isTemplateExpression(node)) return [node.head, ...node.templateSpans.map((s) => s.literal)].map((p) => ({ text: p.text, node: p, whole: false }));
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) return possibleTexts(node.expression);
  if (ts.isConditionalExpression(node)) return [...possibleTexts(node.whenTrue), ...possibleTexts(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return possibleTexts(node.right);
    if ([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.PlusToken].includes(op)) return [...possibleTexts(node.left), ...possibleTexts(node.right)];
  }
  return [];
}
