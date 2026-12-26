/** One limiter for each vendor and model. It admits single requests, not tasks (design 4.8). */
import type { Clock } from '../contracts/index.ts';

export interface Ticket { sentAt: number; release(): void }
interface Waiter { priority: number; since: number; order: number; room: () => boolean; go: (t: Ticket) => void }

export class Limiter {
  private cap: number;
  private inFlight = 0;
  private blockedUntil = 0;
  private lastHalvedAt = -Infinity;
  private lastChange: number;
  private waiting: Waiter[] = [];
  private order = 0;
  private waking = false;
  private readonly clock: Clock;
  private readonly max: number;
  private readonly calmMs: number;
  private readonly ageMs: number;

  constructor(o: { clock: Clock; max: number; calmMs: number; ageMs: number }) {
    this.clock = o.clock;
    this.max = o.max;
    this.cap = o.max;
    this.calmMs = o.calmMs;
    this.ageMs = o.ageMs;
    this.lastChange = o.clock.ms();
  }

  get size(): number {
    this.grow();
    return this.cap;
  }

  admits(): boolean {
    this.grow();
    return this.inFlight + this.waiting.length < this.cap && this.clock.ms() >= this.blockedUntil;
  }

  acquire(o: { priority: number; room: () => boolean; signal?: AbortSignal }): Promise<Ticket> {
    return new Promise((resolve, reject) => {
      if (o.signal?.aborted) return reject(o.signal.reason);
      const stop = (): void => {
        this.waiting = this.waiting.filter((w) => w !== entry);
        reject(o.signal?.reason);
      };
      const entry: Waiter = {
        priority: o.priority, since: this.clock.ms(), order: (this.order += 1), room: o.room,
        go: (t) => {
          o.signal?.removeEventListener('abort', stop);
          resolve(t);
        },
      };
      o.signal?.addEventListener('abort', stop, { once: true });
      this.waiting.push(entry);
      this.pump();
    });
  }

  /** Twelve requests refused together are one burst: only a request sent after the last halving may halve again. */
  rateError(sentAt: number, waitMs: number): void {
    const now = this.clock.ms();
    this.blockedUntil = Math.max(this.blockedUntil, now + waitMs);
    if (sentAt > this.lastHalvedAt) {
      this.cap = Math.max(1, Math.floor(this.cap / 2));
      this.lastHalvedAt = now;
    }
    this.lastChange = now;
    this.pump();
  }

  /** The vendor said how many tokens are left; wait for the reset when the next request would not fit. */
  headroom(left: number, need: number, resetMs: number): void {
    if (left < need && resetMs > 0) this.blockedUntil = Math.max(this.blockedUntil, this.clock.ms() + resetMs);
  }

  pump(): void {
    this.grow();
    const now = this.clock.ms();
    if (now >= this.blockedUntil) {
      const rank = (w: Waiter): number => w.priority - Math.floor((now - w.since) / this.ageMs);
      for (const w of [...this.waiting].sort((a, b) => rank(a) - rank(b) || a.order - b.order)) {
        if (this.inFlight >= this.cap) break;
        if (!w.room()) continue;
        this.waiting = this.waiting.filter((x) => x !== w);
        this.inFlight += 1;
        let open = true;
        w.go({
          sentAt: now,
          release: () => {
            if (!open) return;
            open = false;
            this.inFlight -= 1;
            this.pump();
          },
        });
      }
    }
    if (this.waiting.length && !this.waking) {
      this.waking = true;
      const until = Math.max(this.blockedUntil - now, 0) || Math.min(this.calmMs, 5000);
      void this.clock.sleep(until).then(() => {
        this.waking = false;
        this.pump();
      });
    }
  }

  private grow(): void {
    const steps = Math.floor((this.clock.ms() - this.lastChange) / this.calmMs);
    if (steps < 1) return;
    this.cap = Math.min(this.max, this.cap + steps);
    this.lastChange += steps * this.calmMs;
  }
}
