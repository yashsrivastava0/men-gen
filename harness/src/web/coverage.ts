/** Where each checked item stands, from the records alone (design 7.11). */
import type { CoverageState, VerificationRecord } from '../contracts/index.ts';

/** The newest result of each item. Older code than the screen's newest result means the result is old. */
export function coverage(all: VerificationRecord[]): (VerificationRecord & { state: CoverageState })[] {
  const newest = new Map<string, VerificationRecord>();
  const print = new Map<string, { at: string; fingerprint: string }>();
  for (const v of all) {
    const before = newest.get(v.item);
    if (!before || v.at >= before.at) newest.set(v.item, v);
    const key = v.screen ?? '';
    if (key && (!print.has(key) || v.at >= print.get(key)!.at)) print.set(key, v);
  }
  return [...newest.values()].map((v) => {
    const old = v.screen !== null && print.get(v.screen)?.fingerprint !== v.fingerprint;
    const state: CoverageState = v.verdict === 'did-not-run' ? 'blocked' : old ? 'stale' : v.unsteady ? 'unsteady' : v.verdict === 'pass' ? 'passed' : 'failed';
    return { ...v, state };
  });
}
