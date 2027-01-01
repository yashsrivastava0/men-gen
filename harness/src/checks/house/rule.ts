/** The shape of one house rule (design 7.4) and what every rule may look at. */
import type ts from 'typescript';
import type { AppModel, Problem, ScreenModel } from '../../contracts/index.ts';
import type { FileKind } from '../deps.ts';
import { problem } from '../deps.ts';
import type { SourceView } from '../source.ts';

export interface RuleContext {
  model: AppModel;
  screen: ScreenModel | null;
  classes: Set<string>; // theme names read from global.css: color-main, text-title …
  libraries?: string[]; // added by the owner (shared/libraries.json): a screen or a part may import them
  spoken: Set<string>; // texts of the demo and test data (HR-18)
}
export interface HouseRule {
  id: string;
  covers: FileKind[];
  what: string;
  find(file: SourceView, ctx: RuleContext): Problem[];
}
export const at = (file: SourceView, id: string, node: ts.Node, message: string): Problem =>
  problem(id, file.path, file.line(node), message, { symbol: file.symbol(node) });

export const APP: FileKind[] = ['screen', 'kit', 'theme', 'call', 'rule', 'demo'];
export const DRAWN: FileKind[] = ['screen', 'kit'];
