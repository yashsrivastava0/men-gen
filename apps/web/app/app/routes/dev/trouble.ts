import type { Recording } from "~/demo/recordings/types";
import { direct, playTo, type Until } from "~/session/director";
import type { Link, StudioEvent, StudioEventBody, Transport } from "~/session/types";

/*
 * A connection that fails on purpose, for /dev/situations. It begins with an example's own events up to a
 * place, then tells what the situation needs. The real site has none of this.
 */

export interface Staged {
  /** What was so far: an example, and how far it was played. */
  recording: Recording;
  at: Until;
  /** What is told after that. */
  told?: StudioEventBody[];
  link?: Link;
  /** Every command is refused with this, like an agent that cannot be reached. */
  refuses?: { code: string; text: string };
  /** What `retry` leads to. */
  retry?: StudioEventBody[];
  /** What an approval leads to; the second part comes a moment later. */
  approve?: [StudioEventBody[], StudioEventBody[]];
}

export function stagedTransport(s: Staged): Transport {
  let seq = 0;
  let tell: (events: StudioEvent[]) => void = () => {};
  const log: StudioEvent[] = [];
  const add = (bodies: StudioEventBody[], at = Date.now()) => {
    const events = bodies.map((body) => ({ ...body, seq: ++seq, at }) as StudioEvent);
    log.push(...events);
    tell(events);
  };
  const { idea, title } = s.recording;
  const then = Date.now() - 60_000;
  const { startedAt, commands } = playTo(s.recording, { idea, title }, s.at, then);
  const script = { recording: s.recording, project: { idea, title, startedAt }, commands };
  for (const e of direct(script).filter((x) => x.at <= then)) {
    seq = e.seq;
    log.push(e);
  }
  add(s.told ?? [], Date.now() - 4000);
  return {
    mode: "live",
    open(after, sink) {
      tell = sink.event;
      sink.link(s.link ?? "open");
      sink.event(log.filter((e) => e.seq > after));
      return () => {
        tell = () => {};
      };
    },
    async send(command) {
      await new Promise((done) => window.setTimeout(done, 500));
      if (s.refuses) return { ok: false, ...s.refuses };
      if (command.type === "retry" && s.retry) add(s.retry);
      if (command.type === "approve" && s.approve) {
        const [first, second] = s.approve;
        add(first);
        window.setTimeout(() => add(second), 1500);
      }
      if (command.type === "say") add([{ type: "said", from: "you", text: command.text }]);
      return { ok: true };
    },
  };
}

/** The browser's storage, full or blocked, as long as the returned function is not called. */
export function breakStorage(how: "full" | "blocked"): () => void {
  const real = window.localStorage;
  const no = (name: string) => {
    throw new DOMException("On purpose, for /dev/situations", name);
  };
  const full = new Proxy(real, {
    get: (_, key) => {
      if (key === "setItem") return () => no("QuotaExceededError");
      const value = Reflect.get(real, key) as unknown;
      return typeof value === "function" ? value.bind(real) : value;
    },
  });
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get: () => (how === "full" ? full : no("SecurityError")),
  });
  return () => Reflect.deleteProperty(window, "localStorage");
}
