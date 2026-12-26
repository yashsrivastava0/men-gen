/** Aborts a request with no first event, or whose stream goes quiet (design 6.12, `silent`). */
import type { Clock } from '../contracts/index.ts';

const TICK = 15_000;
const SLEPT = 60_000;

export class SilenceWatch {
  private last = 0;
  private started = false;
  private readonly stopper = new AbortController();

  constructor(clock: Clock, firstMs: number, quietMs: number, onSilent: (say: string) => void) {
    this.last = clock.ms();
    void (async () => {
      for (;;) {
        const limit = this.started ? quietMs : firstMs;
        const before = clock.ms();
        const nap = Math.min(TICK, Math.max(1, this.last + limit - before));
        await clock.sleep(nap, this.stopper.signal);
        const now = clock.ms();
        if (now - before > nap + SLEPT) this.last = now; // the laptop slept: start the timer again
        else if (now - this.last >= (this.started ? quietMs : firstMs)) {
          return onSilent(this.started ? `error silent: no event for ${quietMs / 1000} s.` : `error silent: no first event after ${firstMs / 1000} s.`);
        }
      }
    })().catch(() => undefined); // stopped: the request ended
    this.beat = () => {
      this.last = clock.ms();
      this.started = true;
    };
  }

  beat: () => void;
  stop(): void {
    this.stopper.abort();
  }
}
