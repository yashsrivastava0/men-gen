import type { WorkKind } from "../types";
import type { AgentSink, LiveEvent } from "./agent";
import { read } from "./http";
import { type Json, number, object } from "./json";
import { follow } from "./stream";

/**
 * Follows a run of Research or Spec. Both number their events, tell the old ones again and close the stream
 * when a run rests or ends. What an event means is for the agent's own part to say (`tell`), in order and
 * one batch at a time, because it may have to ask for more first.
 */
export interface Feed<E> {
  /** Address of the run; its events are below it. */
  path: string;
  work: WorkKind;
  sink: AgentSink;
  event: (sent: unknown, seq: number) => E;
  /** After this one nothing more comes for now. */
  isLast: (e: E) => boolean;
  /**
   * Turns events into what the page has to know. `left`: those that cannot be told now, because something they
   * need could not be had; they wait until `again`. `behind`: these are of before the page came.
   */
  tell: (events: E[], behind: boolean) => Promise<{ told: LiveEvent[]; left?: E[] }>;
  /** The run waits its turn and has said nothing yet. */
  silent?: () => LiveEvent[];
}

export interface RunFeed {
  /** Something new is expected. */
  wake: () => void;
  /** Tells something that did not come as an event. */
  say: (events: LiveEvent[]) => void;
  /** The run as it is now, or null when it cannot be read. */
  look: () => Promise<Json | null>;
  /** Events wait, because something they need could not be had. */
  readonly stuck: boolean;
  again: () => void;
  close: () => void;
}

export function followRun<E>({ path, work, sink, event, isLast, tell, silent }: Feed<E>): RunFeed {
  let waiting: E[] = [];
  /** The last event there was when the page came: until then everything is told at once. */
  let until: number | null = null;
  let seen = 0;
  let ended = false;
  let busy = false;
  let closed = false;
  let stuck = false;
  let behind = true;

  const say = (events: LiveEvent[]) => {
    if (!closed && events.length > 0) sink.events(events);
  };

  async function pump() {
    if (busy || closed || stuck || until === null || seen < until) return;
    busy = true;
    while (waiting.length > 0 && !closed && !stuck) {
      const batch = waiting;
      waiting = [];
      const { told, left = [] } = await tell(batch, behind);
      behind = false;
      waiting = [...left, ...waiting];
      stuck = left.length > 0;
      say(told);
    }
    busy = false;
  }

  const stream = follow({
    path: `${path}/events`,
    after: 0,
    event: (sent, seq) => {
      const e = event(sent, seq);
      seen = seq;
      ended = isLast(e);
      waiting.push(e);
      void pump();
    },
    link: sink.link,
    // the stream also closes after the last event of an earlier part, when the run went on later
    more: () => !ended || seen < (until ?? 0),
  });

  void read(path).then((reply) => {
    if (closed) return;
    until = reply.ok ? (number(object(reply.data).last_seq) ?? 0) : 0;
    if (!reply.ok && reply.code === "not_found")
      return say([
        { at: Date.now(), type: "work.failed", work, code: "not_found", text: reply.text, retry: false },
      ]);
    if (until === 0 && seen === 0 && reply.ok) say(silent?.() ?? []);
    if (seen < until) stream.wake();
    void pump();
  });

  return {
    wake: stream.wake,
    say,
    look: async () => {
      const reply = await read(path);
      return reply.ok ? object(reply.data) : null;
    },
    get stuck() {
      return stuck;
    },
    again() {
      stuck = false;
      void pump();
    },
    close() {
      closed = true;
      stream.close();
    },
  };
}
