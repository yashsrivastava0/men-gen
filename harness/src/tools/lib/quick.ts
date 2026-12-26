/** The few words after a write: does the file parse and do its imports exist? A check that did not run says so. */
import { messageOf } from '../../core/index.ts';
import type { Session } from './types.ts';

export async function quickText(s: Session, path: string): Promise<string> {
  try {
    const problems = await s.deps.checks.quick(s.copy, path);
    if (!problems.length) return 'parse and imports: pass';
    const rows = problems.slice(0, 10).map((p) => `  ${p.line ? `line ${p.line}: ` : ''}${p.message}`);
    return `parse and imports: fail\n${rows.join('\n')}${problems.length > 10 ? `\n  and ${problems.length - 10} more` : ''}`;
  } catch (error) {
    return `parse and imports: did-not-run (${messageOf(error)})`;
  }
}
