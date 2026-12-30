/** Runs async jobs one after another. A failed job does not stop the next one. */
export class SerialQueue {
  private tail: Promise<unknown> = Promise.resolve();
  private count = 0;
  run<T>(job: () => Promise<T>): Promise<T> {
    this.count += 1;
    const next = this.tail.then(job, job);
    this.tail = next.then(() => (this.count -= 1), () => (this.count -= 1));
    return next;
  }
  get length(): number {
    return this.count;
  }
  idle(): Promise<unknown> {
    return this.tail;
  }
}

/** At most `limit` holders at a time, first come first served. `take` returns the function that gives the seat back. */
export class Seats {
  private free: number;
  private waiting: (() => void)[] = [];
  readonly limit: number;
  constructor(limit: number) {
    this.limit = limit;
    this.free = limit;
  }
  async take(signal?: AbortSignal): Promise<() => void> {
    signal?.throwIfAborted();
    if (this.free > 0) this.free -= 1;
    else {
      await new Promise<void>((resolve, reject) => {
        const stop = () => {
          this.waiting = this.waiting.filter((w) => w !== go);
          reject(signal?.reason);
        };
        const go = () => {
          signal?.removeEventListener('abort', stop);
          resolve();
        };
        this.waiting.push(go);
        signal?.addEventListener('abort', stop, { once: true });
      });
    }
    let given = false;
    return () => {
      if (given) return;
      given = true;
      const next = this.waiting.shift();
      if (next) next();
      else this.free += 1;
    };
  }
  get queued(): number {
    return this.waiting.length;
  }
}
