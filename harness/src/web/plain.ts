/** The report is read by a person: tool output and the words meant for workers become plain sentences (design 7.22). */
import type { FaultRecord, TaskRecord, VerificationRecord } from '../contracts/index.ts';

/** What went wrong with a test, by what its tool said; the first that fits. */
const WHY: [RegExp, string][] = [
  [/proves_nothing/, 'its test would pass even if nothing worked, so it proves nothing'],
  [/Timeout(Error)?[:\s]|timeout \d+ ?ms|timed out/i, 'what the test looked for did not appear in time'],
  [/toHaveText|toContainText/, 'the words on the screen were not the expected ones'],
  [/toBeVisible|toBeHidden/, 'something was not visible, or not hidden, as it should be'],
  [/expect\(|AssertionError/, 'the result was not the expected one'],
  [/\bTS\d{4}\b/, 'the code does not type-check'],
];

export const firstSentence = (text: string, limit = 200): string => {
  const one = /^[\s\S]*?[.!?](?=\s|$)/.exec(text.trim())?.[0] ?? text.trim();
  return one.length > limit ? `${one.slice(0, limit - 1).trimEnd()}…` : one;
};

function plainFault(f: FaultRecord): string {
  if (f.check === 'BK-stub') return `${f.file ?? f.symbol ?? 'a part'} was never written`;
  const why = WHY.find(([said]) => said.test(f.message))?.[1];
  // a test fault: "TC-08 SCR-003.book a lost answer is safe: TimeoutError: …" or 'error proves_nothing: "<title>" passes …'
  const title = /^error proves_nothing: "([^"]+)"/.exec(f.message)?.[1]
    ?? (why ? /^([\s\S]+?):\s+(?:[A-Za-z]*Error\b|expect\()/.exec(f.message)?.[1] : undefined);
  if (title && why) return `${firstSentence(title.replace(/^TC-\d+\s+/, ''), 140)}: ${why}`;
  return firstSentence(f.message.split('\n')[0]!.replace(/^(error|Error)\s+[\w-]+:\s*/, ''));
}

/** The open faults that still say something: not one a later run of its test answered, nor one of a screen that is a placeholder. */
export function currentFaults(faults: FaultRecord[], results: VerificationRecord[], placeholders: Set<string>): { screen: string | null; message: string; detail: string; attempts: number }[] {
  const newest = new Map<string, VerificationRecord>();
  for (const v of results) {
    const key = `${v.check} ${v.item}`, before = newest.get(key);
    if (!before || v.at >= before.at) newest.set(key, v);
  }
  const answered = (f: FaultRecord) => [...newest.values()].some((v) => v.verdict === 'pass' && v.at > f.last_seen && v.check === f.check
    && (f.check === v.item || f.message.includes(`${v.item} `)));
  const seen = new Set<string>();
  return faults
    .filter((f) => (f.status === 'open' || f.status === 'unfixed') && !(f.screen && placeholders.has(f.screen)) && !answered(f))
    .flatMap((f) => {
      const message = plainFault(f), once = `${f.screen} ${message}`;
      if (seen.has(once)) return [];
      seen.add(once);
      return [{ screen: f.screen, message, detail: f.message, attempts: f.attempts }];
    });
}

/** What a finished task had to do without: a shared change it asked for and did not get. */
export function builtWithout(tasks: TaskRecord[]): string[] {
  return tasks.filter((t) => t.status === 'done' && t.degraded.length).flatMap((t) => t.degraded.map((line) => {
    const at = line.indexOf(': ');
    const what = firstSentence(at < 0 ? line : line.slice(0, at), 90);
    const minutes = /longer than (\d+) minutes/.exec(line)?.[1];
    return `${t.title}: built without a shared change it asked for, "${what}" (${minutes ? `not ready in ${minutes} minutes` : 'it was refused'})`;
  }));
}
