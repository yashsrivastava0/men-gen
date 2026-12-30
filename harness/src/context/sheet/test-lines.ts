/** The book's test lines, and which of them need a written test (design 7.6). */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { oneLine } from '../text.ts';

const MONEY = /\b(price|pay|paid|payment|amount|total|refund|fee|tip|cost|money)\b/i;
const PERMISSION = /\b(signed out|sign in|not allowed|permission|invited|other (user|person|parent))\b/i;
const SAVED = /\b(saved?|kept|no answer|lost|second phone|other phone|twice)\b/i;

export function testLines(model: AppModel, s: ScreenModel, tagged: boolean): string[] {
  return Object.keys(s.tests).sort().filter((id) => !s.tests[id]!.replaced_by).map((id) => {
    const t = s.tests[id]!;
    const text = oneLine(`Given ${t.given} When ${t.when} Then ${t.then}`);
    const rules = t.rules.length ? ` [${t.rules.join(', ')}]` : '';
    return `- ${id}${tagged ? ` {${tags(model, s, text, t.rules).join(', ') || 'not needed'}}` : ''} ${text}${rules}`;
  });
}

function tags(model: AppModel, s: ScreenModel, text: string, rules: string[]): string[] {
  const all = `${text} ${rules.map((r) => model.rules[r]?.text ?? '').join(' ')}`;
  const named = Object.values(s.actions).filter((a) => a.label && text.includes(a.label));
  return [
    ...(named.length ? ['main action'] : []), ...(MONEY.test(all) ? ['money'] : []), ...(PERMISSION.test(text) ? ['permission'] : []),
    ...(SAVED.test(text) || named.some((a) => model.calls[a.call]?.writes) ? ['saved data'] : []),
    ...(named.some((a) => !a.call) ? ['no server call'] : []), ...(rules.some((r) => model.rules[r]?.formula) ? ['worked out on screen'] : []),
  ];
}
