import { direct, type Script } from "./director";
import { packageMarkdown } from "./package";
import type { SendResult, StudioCommand, StudioEvent, Transport } from "./types";

/**
 * A recorded example as a connection: the page cannot tell it from our agents. It works out the whole
 * log from the script (director.ts) and hands over each event when its time comes.
 */
export interface ReplaySource {
  /** The example and the commands so far. */
  script(): Script;
  /** Saves one command; it is part of `script()` afterwards. */
  save(command: StudioCommand, at: number): void;
  /** Calls back when the commands changed somewhere else (another tab). */
  onChange?(listener: () => void): () => void;
}

/** Events closer together than this arrive together. Text is written evenly by the page (smooth.ts). */
const STEP_MS = 50;
/** Timers longer than this are cut into pieces, because a sleeping computer stretches them. */
const LONGEST_WAIT = 20_000;

export function replayTransport(source: ReplaySource): Transport {
  let log: StudioEvent[] = [];
  let commands = -1;
  let given = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let deliver: ((events: StudioEvent[]) => void) | null = null;

  const refresh = () => {
    const script = source.script();
    if (script.commands.length === commands) return;
    commands = script.commands.length;
    log = direct(script);
  };

  const pump = () => {
    clearTimeout(timer);
    if (!deliver) return;
    const now = Date.now();
    const due: StudioEvent[] = [];
    // the log is in order of time and its numbers have no gaps, so `given` is also the index
    while (given < log.length && (log[given] as StudioEvent).at <= now) {
      due.push(log[given] as StudioEvent);
      given += 1;
    }
    if (due.length > 0) deliver(due);
    const next = log[given];
    if (next) timer = setTimeout(pump, Math.min(LONGEST_WAIT, Math.max(STEP_MS, next.at - Date.now())));
  };

  return {
    mode: "example",
    open(after, sink) {
      deliver = sink.event;
      given = after;
      refresh();
      sink.link("open");
      pump();
      const again = () => {
        refresh();
        pump();
      };
      const off = source.onChange?.(again);
      const onShow = () => {
        if (!document.hidden) pump();
      };
      document.addEventListener("visibilitychange", onShow);
      return () => {
        clearTimeout(timer);
        deliver = null;
        off?.();
        document.removeEventListener("visibilitychange", onShow);
      };
    },
    async document() {
      return documentOf(log);
    },
    async send(command): Promise<SendResult> {
      source.save(command, Date.now());
      refresh();
      pump();
      return { ok: true };
    },
  };
}

/** The long document of the approval page, as far as the example has come. */
function documentOf(log: readonly StudioEvent[]): string | null {
  const now = Date.now();
  const last = log.findLast((e) => e.type === "package.ready" && e.at <= now);
  return last?.type === "package.ready" && last.package ? packageMarkdown(last.package) : null;
}

/** A finished example to look through: everything has happened, and nothing can be changed. */
export function lookTransport(script: Script): Transport {
  return {
    mode: "look",
    open(after, sink) {
      sink.link("open");
      sink.event(direct(script).filter((e) => e.seq > after));
      return () => {};
    },
    async document() {
      return documentOf(direct(script));
    },
    async send(): Promise<SendResult> {
      return {
        ok: false,
        code: "read_only",
        text: "This is a finished example. Start your own app to answer the questions yourself.",
      };
    },
  };
}
