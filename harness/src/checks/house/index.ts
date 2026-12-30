/** All house rules (design 7.4), and running them over files. HR-01 is the lease step, HR-02 the parse step. */
import type { Problem } from '../../contracts/index.ts';
import { kindOf } from '../deps.ts';
import type { SourceView } from '../source.ts';
import { actingRules } from './acting.ts';
import { globalRules } from './globals.ts';
import { importRules } from './imports.ts';
import { lookRules } from './look.ts';
import type { HouseRule, RuleContext } from './rule.ts';
import { wordRules } from './words.ts';

export const HOUSE_RULES: HouseRule[] = [...importRules, ...lookRules, ...wordRules, ...actingRules, ...globalRules].sort((a, b) => (a.id < b.id ? -1 : 1));

export function runHouseRules(file: SourceView, ctx: RuleContext): Problem[] {
  const kind = kindOf(file.path);
  return HOUSE_RULES.filter((r) => r.covers.includes(kind)).flatMap((r) => r.find(file, ctx));
}
/** names of the theme, read from the generated global.css: `--color-main: …` gives color-main */
export const themeNames = (css: string): Set<string> => new Set([...css.matchAll(/--([a-z][\w-]*)\s*:/gi)].map((m) => m[1]!));
