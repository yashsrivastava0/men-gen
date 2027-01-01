/** The book's test lines. Which of them need a written test is told to the test writer apart (checks/checklist). */
import type { ScreenModel } from '../../contracts/index.ts';
import { oneLine } from '../text.ts';

export function testLines(s: ScreenModel): string[] {
  return Object.keys(s.tests).sort().filter((id) => !s.tests[id]!.replaced_by).map((id) => {
    const t = s.tests[id]!;
    const rules = t.rules.length ? ` [${t.rules.join(', ')}]` : '';
    return `- ${id} ${oneLine(`Given ${t.given} When ${t.when} Then ${t.then}`)}${rules}`;
  });
}
