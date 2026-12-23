import { createParser } from "eventsource-parser";
import type { Link } from "../types";
import { AGENTS } from "./http";

/**
 * Follows what an agent says, as it happens (server-sent events). The browser's own EventSource cannot
 * notice a connection that has gone silent and cannot be told to rest, so this one is our own:
 *
 * - it goes on after the last event it has, so nothing is missed and nothing comes twice;
 * - after each failure it waits longer, up to half a minute, and tries at once when the network is back;
 * - a connection that says nothing for a while (the agents send a sign of life every 15 s) is replaced;
 * - it rests when the page has been hidden for long, and catches up when someone looks again.
 */
export interface Followed {
  /** Address below /agents, without `after`. */
  path: string;
  /** The last event already known. */
  after: number;
  /** One event, with its number. */
  event: (data: unknown, id: number) => void;
  link: (link: Link) => void;
  /** The agent closed the stream. False: there is nothing more to follow for now. */
  more?: () => boolean;
}

export interface Following {
  /** Connect now if it is not connected: something new is expected. */
  wake: () => void;
  close: () => void;
}

export const TIMES = {
  /** Three signs of life missed. */
  silent: 45_000,
  /** Hidden this long, the page stops listening. Longer than most waits, so the tab's title still changes. */
  hidden: 10 * 60_000,
  /** After a connection that worked. */
  soon: 300,
  waits: [1000, 2000, 4000, 8000, 15_000, 30_000],
  /** After this many failures in a row the page says "offline" and not "reconnecting". */
  offlineAfter: 4,
};
/** An event of the agents is a few kilobytes; a megabyte is a mistake or an attack. */
const LARGEST_EVENT = 1_000_000;

const hidden = () => typeof document !== "undefined" && document.hidden;

export function follow({ path, after, event, link, more = () => true }: Followed): Following {
  let last = after;
  let failures = 0;
  let closed = false;
  let connection: AbortController | null = null;
  let next: ReturnType<typeof setTimeout> | undefined;
  let silence: ReturnType<typeof setTimeout> | undefined;
  let rest: ReturnType<typeof setTimeout> | undefined;

  const drop = () => {
    clearTimeout(next);
    clearTimeout(silence);
    connection?.abort();
    connection = null;
  };

  const again = (ms: number) => {
    clearTimeout(next);
    next = setTimeout(connect, ms);
  };

  /** A little chance in the waiting time, so many pages do not come back in the same second. */
  const waiting = () => {
    const wait = TIMES.waits[Math.min(failures, TIMES.waits.length) - 1] ?? TIMES.soon;
    return wait * (0.85 + Math.random() * 0.3);
  };

  const receive = (id: string | undefined, text: string) => {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return;
    }
    const n = Number(id);
    // an event without a number cannot be told from a repeat; the agents number every one that counts
    if (!Number.isSafeInteger(n) || n <= last) return;
    last = n;
    event(data, n);
  };

  async function connect() {
    if (closed || connection) return;
    const mine = new AbortController();
    connection = mine;
    const alive = () => {
      clearTimeout(silence);
      silence = setTimeout(() => mine.abort(), TIMES.silent);
    };
    let gone = false;
    let heard = false;
    alive();
    try {
      const res = await fetch(`${AGENTS}${path}?after=${last}`, {
        headers: { Accept: "text/event-stream" },
        cache: "no-store",
        redirect: "error",
        signal: mine.signal,
      });
      // refused for good: asking again would be refused again
      gone = res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429;
      const events = (res.headers.get("content-type") ?? "").includes("text/event-stream");
      if (!res.ok || !res.body || !events) throw new Error(`stream: ${res.status}`);
      link("open");
      const parser = createParser({
        maxBufferSize: LARGEST_EVENT,
        onEvent: (message) => {
          if (connection !== mine) return;
          heard = true;
          receive(message.id, message.data);
        },
        onError: (error) => {
          if (error.type === "max-buffer-size-exceeded") mine.abort();
        },
      });
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done || mine.signal.aborted) break;
        alive();
        parser.feed(decoder.decode(value, { stream: true }));
      }
      failures = heard ? 0 : failures + 1;
    } catch {
      failures = heard ? 1 : failures + 1;
    }
    // someone else took over: the page closed it, rests, or asked for a new connection
    if (closed || connection !== mine) return;
    clearTimeout(silence);
    connection = null;
    if (gone) return link("offline");
    // nothing more to follow for now; `wake` starts it again
    if (!more()) return;
    if (failures > 0) link(failures >= TIMES.offlineAfter ? "offline" : "reconnecting");
    again(waiting());
  }

  const wake = () => {
    if (closed || connection) return;
    failures = 0;
    clearTimeout(next);
    void connect();
  };

  const onVisible = () => {
    clearTimeout(rest);
    if (hidden()) {
      rest = setTimeout(drop, TIMES.hidden);
    } else if (!connection) wake();
  };

  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
  if (typeof window !== "undefined") window.addEventListener("online", wake);
  link("connecting");
  void connect();

  return {
    wake,
    close() {
      closed = true;
      clearTimeout(rest);
      drop();
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
      if (typeof window !== "undefined") window.removeEventListener("online", wake);
    },
  };
}
