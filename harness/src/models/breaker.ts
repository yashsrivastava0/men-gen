/** Circuit breaker for one model: 5 connection or server errors in a row open it, one probe closes it (design 4.8). */
import type { Clock } from '../contracts/index.ts';

const IN_A_ROW = 5;

export class Breaker {
  private failures = 0;
  private openedAt: number | null = null;
  private nextProbe = 0;
  private waitMs = 5000;
  private unreachable = false;
  private readonly clock: Clock;
  private readonly maxMs: number;

  constructor(clock: Clock, maxMs: number) {
    this.clock = clock;
    this.maxMs = maxMs;
  }

  get open(): boolean {
    return this.openedAt !== null;
  }

  /** the last failure was the connection, not an answer that said no: then no model of this vendor can be reached */
  get offline(): boolean {
    return this.unreachable;
  }

  /** false: the outage is longer than `outage.max_min`; the caller goes to the backup model */
  async pass(signal?: AbortSignal): Promise<boolean> {
    while (this.openedAt !== null) {
      const now = this.clock.ms();
      if (now - this.openedAt >= this.maxMs) return false;
      if (now >= this.nextProbe) {
        this.nextProbe = now + this.waitMs; // this caller is the probe, the others wait on
        return true;
      }
      await this.clock.sleep(Math.min(this.nextProbe - now, this.maxMs - (now - this.openedAt)), signal);
    }
    return true;
  }

  ok(): void {
    this.failures = 0;
    this.openedAt = null;
    this.waitMs = 5000;
  }

  fail(offline = false): void {
    this.unreachable = offline;
    this.failures += 1;
    if (this.failures < IN_A_ROW) return;
    const now = this.clock.ms();
    if (this.openedAt === null) this.openedAt = now;
    else this.waitMs = Math.min(this.waitMs * 2, 60_000);
    this.nextProbe = now + this.waitMs;
  }
}
