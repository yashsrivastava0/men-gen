/** Active time, the stall watch and the room left in the conversation (design 5.1 and 6.9). */
import type { Clock, ResolvedModel, Settings } from '../contracts/index.ts';

const TICK = 15_000;
const SLEPT = 60_000;

/** Counts only time in which the worker works; aborts a request in which nothing moves for `stall_s`. */
export class WorkTime {
  private active = 0;
  private from = 0;
  private waits = 0;
  private lastMove = 0;
  private streaming = false;
  private readonly clock: Clock;
  private readonly stopper = new AbortController();

  constructor(clock: Clock, stallMs: number, onStall: () => void) {
    this.clock = clock;
    this.from = clock.ms();
    this.lastMove = this.from;
    void (async () => {
      for (;;) {
        const before = clock.ms();
        await clock.sleep(TICK, this.stopper.signal);
        const now = clock.ms();
        if (now - before > TICK + SLEPT) { // the laptop slept: that time is nobody's
          this.from = now;
          this.lastMove = now;
        } else if (this.streaming && this.waits === 0 && now - this.lastMove >= stallMs) {
          this.lastMove = now;
          onStall();
        }
      }
    })().catch(() => undefined); // stopped: the conversation ended
  }

  wait(on: boolean): void {
    this.bank();
    this.waits = Math.max(0, this.waits + (on ? 1 : -1));
    this.move();
  }

  request(on: boolean): void {
    this.streaming = on;
    this.move();
  }

  move(): void {
    this.lastMove = this.clock.ms();
  }

  ms(): number {
    this.bank();
    return Math.round(this.active);
  }

  stop(): void {
    this.stopper.abort();
  }

  private bank(): void {
    const now = this.clock.ms();
    if (this.waits === 0) this.active += now - this.from;
    this.from = now;
  }
}

/** Pi's rule: 3.5 characters a token, 4,800 characters a picture; corrected by what the vendor really counted. */
export class Room {
  private held = 0;
  private ratio = 1;
  private counted = 0; // messages the vendor has counted

  /** after a reply: `messages` holds everything up to and with that reply */
  count(tokensIn: number, tokensOut: number, messagesBefore: readonly unknown[], total: number): void {
    const guess = guessTokens(messagesBefore);
    if (guess > 0 && tokensIn > 0) this.ratio = Math.min(3, Math.max(0.5, tokensIn / guess));
    this.held = tokensIn + tokensOut;
    this.counted = total;
  }

  /** Tokens cut from the history (C3): the next request is that much smaller. */
  drop(tokens: number): void {
    this.held = Math.max(0, this.held - tokens);
  }

  /** how many real tokens one guessed token has been */
  get measure(): number {
    return this.ratio;
  }

  left(model: ResolvedModel, context: Settings['context'], messages: readonly unknown[]): number {
    const { record } = model;
    // What is sent stops where the price goes up, unless the record says how far past it may grow. The answer is not
    // priced as input, so there it does not count; the window and a job's soft cap hold the answer too.
    // The price step is no wall: going over costs one dearer request and a handover makes no request of its own, so far
    // less is kept back before it than before a wall. Keeping the full reserve left a screen worker, which opens at
    // 60,000 to 75,000 tokens, a step or two before it had to hand over.
    const step = record.context_cap ?? record.price_step?.above;
    const beforeStep = step === undefined ? Infinity : step + context.reserve - Math.min(context.reserve, STEP_KEEP);
    const whole = Math.min(record.window, model.softCap ?? Infinity) - model.output;
    const added = guessTokens(messages.slice(this.counted)) * this.ratio;
    return Math.floor(Math.min(beforeStep, whole) - this.held - added * (1 + context.margin));
  }
}

/** Tokens kept back before a price step. The margin on the guessed tokens is on top of it. */
const STEP_KEEP = 5000;

export function guessTokens(messages: readonly unknown[]): number {
  let pictures = 0;
  const text = messages.length ? JSON.stringify(messages, (key, value: unknown) => {
    if (value && typeof value === 'object' && (value as { type?: string }).type === 'image') {
      pictures += 1;
      return undefined;
    }
    return key === 'timestamp' || key === 'usage' || key === 'details' ? undefined : value;
  }) : '';
  return Math.ceil((text.length + pictures * 4800) / 3.5);
}
