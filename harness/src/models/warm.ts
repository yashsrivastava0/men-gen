/** Which fronts the vendor's cache still holds: used less than the cache life minus 60 seconds ago (design 6.6). */
import type { CallIdentity, Clock, JobName, ModelRecord, Settings } from '../contracts/index.ts';

const UNIT: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000 };
export const lifeMs = (life: string): number => Number.parseFloat(life) * (UNIT[life.at(-1) ?? 'm'] ?? 60_000);

export class WarmFronts {
  private readonly used = new Map<string, number>();
  private readonly clock: Clock;
  private readonly front: string;

  constructor(clock: Clock, cache: Settings['cache']) {
    this.clock = clock;
    this.front = cache.life_front;
  }

  /** `front` is WorkerContext.hash, handed on by the runner */
  mark(record: ModelRecord, who: CallIdentity, sentAt: number, front?: string): void {
    for (const key of [front, who.job, who.group]) {
      if (key) this.used.set(`${record.id}|${who.job}|${key}`, sentAt); // a life counts from the start of the request
    }
  }

  has(record: ModelRecord, job: JobName, key: string): boolean {
    const at = this.used.get(`${record.id}|${job}|${key}`);
    if (at === undefined) return false;
    const life = record.cache.lives.includes(this.front) ? this.front : (record.cache.lives[0] ?? '5m');
    return this.clock.ms() - at < lifeMs(life) - 60_000;
  }
}
