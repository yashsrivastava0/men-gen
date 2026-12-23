/**
 * Turns text that arrives in lumps into text that is written evenly. A model or a network sends 5
 * characters, then 400; shown as they come, a page stutters. Each frame shows enough to work off what is
 * waiting in about a third of a second, so the page never falls behind and never jumps. A hidden tab, or
 * someone who prefers no motion, gets everything at once.
 */
export interface Smoother {
  /** Everything that has arrived so far (the whole text, not the new piece). */
  push(text: string): void;
  /** Shows the rest now. */
  flush(): void;
  stop(): void;
}

interface Clock {
  now(): number;
  frame(run: () => void): number;
  cancel(id: number): void;
  hidden(): boolean;
}

const browser: Clock = {
  now: () => performance.now(),
  frame: (run) => requestAnimationFrame(run),
  cancel: (id) => cancelAnimationFrame(id),
  hidden: () => document.hidden,
};

/** Milliseconds to clear what is waiting. */
const CATCH_UP = 300;
/** Characters a second it writes at least, so the last few do not trickle. */
const LEAST = 90;

export function smoother(
  show: (text: string) => void,
  { still = false, clock = browser }: { still?: boolean; clock?: Clock } = {},
): Smoother {
  let target = "";
  let shown = 0;
  let id = 0;
  let last = 0;
  let owed = 0;

  const all = () => {
    if (id) clock.cancel(id);
    id = 0;
    owed = 0;
    if (shown === target.length) return;
    shown = target.length;
    show(target);
  };

  const step = () => {
    id = 0;
    if (clock.hidden()) return all();
    const now = clock.now();
    const passed = Math.min(100, now - last);
    last = now;
    const waiting = target.length - shown;
    owed += Math.max((waiting * passed) / CATCH_UP, (LEAST * passed) / 1000);
    const n = Math.min(waiting, Math.floor(owed));
    if (n > 0) {
      owed -= n;
      shown = safeCut(target, shown + n);
      show(target.slice(0, shown));
    }
    if (shown < target.length) id = clock.frame(step);
    else owed = 0;
  };

  return {
    push(text) {
      // a different text (another file, a new version) starts again
      if (!text.startsWith(target.slice(0, shown))) shown = 0;
      target = text;
      if (still || clock.hidden()) return all();
      if (!id && shown < target.length) {
        last = clock.now();
        id = clock.frame(step);
      }
    },
    flush: all,
    stop() {
      if (id) clock.cancel(id);
      id = 0;
    },
  };
}

/** Never cuts an emoji or an accented letter in half: moves on to the end of the pair. */
function safeCut(text: string, at: number): number {
  const code = text.charCodeAt(at - 1);
  return code >= 0xd800 && code <= 0xdbff ? Math.min(text.length, at + 1) : at;
}
