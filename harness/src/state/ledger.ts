/** What was spent, in whole micro-dollars. The file is the truth; the sums are kept in memory (design 4.15). */
import type { JobName, LedgerLine, Phase } from '../contracts/index.ts';
import { HarnessError } from '../core/index.ts';
import { LineFile } from './lines.ts';

export function createLedger(path: string) {
  const file = new LineFile<LedgerLine>(path);
  let sums = new Map<string, { task: string | null; phase: Phase; job: JobName; total: number }>();

  function count(line: LedgerLine): void {
    const key = `${line.phase}|${line.job}|${line.task ?? ''}`;
    const sum = sums.get(key) ?? { task: line.task, phase: line.phase, job: line.job, total: 0 };
    sum.total += line.cost_micro_usd;
    sums.set(key, sum);
  }

  return {
    async load(): Promise<void> {
      const rows = await file.read();
      sums = new Map();
      rows.forEach(count);
    },
    /** The sum rises at once, even if the disk fails: the money is gone either way. */
    async add(line: LedgerLine): Promise<void> {
      if (!Number.isFinite(line.cost_micro_usd) || line.cost_micro_usd < 0) {
        throw new HarnessError('bad_money', `A cost must be a whole number of micro-dollars, not ${line.cost_micro_usd}.`);
      }
      const whole = { ...line, cost_micro_usd: Math.ceil(line.cost_micro_usd) };
      count(whole);
      await file.append(whole);
    },
    spent(by: { task?: string; phase?: Phase; job?: JobName } = {}): number {
      let total = 0;
      for (const s of sums.values()) {
        if (by.task !== undefined && s.task !== by.task) continue;
        if (by.phase !== undefined && s.phase !== by.phase) continue;
        if (by.job !== undefined && s.job !== by.job) continue;
        total += s.total;
      }
      return total;
    },
    idle: () => file.idle(),
  };
}
