import type { Clock } from '../contracts/index.ts';

export const systemClock: Clock = {
  now: () => new Date(),
  ms: () => performance.now(),
  sleep: (ms, signal) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason);
      const stop = () => {
        clearTimeout(timer);
        reject(signal?.reason);
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', stop);
        resolve();
      }, ms);
      signal?.addEventListener('abort', stop, { once: true });
    }),
};

/** For tests: time moves only when told to. */
export class FakeClock implements Clock {
  private at: number;
  private waiting: { until: number; done: () => void }[] = [];
  constructor(start = '2026-12-27T10:00:00.000Z') {
    this.at = Date.parse(start);
  }
  now(): Date {
    return new Date(this.at);
  }
  ms(): number {
    return this.at;
  }
  sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason);
      const entry = { until: this.at + ms, done: resolve };
      this.waiting.push(entry);
      signal?.addEventListener('abort', () => {
        this.waiting = this.waiting.filter((w) => w !== entry);
        reject(signal.reason);
      }, { once: true });
    });
  }
  async advance(ms: number): Promise<void> {
    this.at += ms;
    const due = this.waiting.filter((w) => w.until <= this.at).sort((a, b) => a.until - b.until);
    this.waiting = this.waiting.filter((w) => w.until > this.at);
    for (const w of due) w.done();
    await new Promise((r) => setImmediate(r));
  }
}
