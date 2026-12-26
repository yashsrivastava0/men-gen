/**
 * Server-sent events from a sequence number on. Subscribes first, then replays, so nothing falls between;
 * a page too far behind gets a fresh snapshot instead (design 8.1, "Protocol"). Never waits for a slow page.
 */
import { clearInterval, setInterval } from 'node:timers';
import type { HarnessEvent, StateStore } from '../contracts/index.ts';
import { redactDeep } from '../core/index.ts';

const REPLAY_MAX = 500;
const BEHIND_MAX_BYTES = 1_000_000;
const BEAT_MS = 15_000;

export function eventStream(o: { state: StateStore; from: number; boot: string; snapshot: () => { seq: number } }): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let close = () => {};
  return new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      let last = o.from;
      const early: HarnessEvent[] = [];
      let replaying = true;
      const send = (name: string, data: unknown, id?: number) => {
        if (!open) return;
        controller.enqueue(encoder.encode(`${id === undefined ? '' : `id: ${id}\n`}event: ${name}\ndata: ${JSON.stringify(data)}\n\n`));
        if ((controller.desiredSize ?? 0) < -BEHIND_MAX_BYTES) end(); // it comes back and catches up
      };
      const pass = (event: HarnessEvent) => {
        if (event.seq <= last) return;
        last = event.seq;
        send('change', redactDeep(event), event.seq);
      };
      const stopListening = o.state.subscribe((event) => (replaying ? early.push(event) : pass(event)));
      const beat = setInterval(() => send('beat', { seq: last }), BEAT_MS);
      beat.unref();
      const end = () => {
        if (!open) return;
        open = false;
        stopListening();
        clearInterval(beat);
        try {
          controller.close();
        } catch {
          // the page has already gone: there is nothing left to close
        }
      };
      close = end;
      send('hello', { boot: o.boot });
      const missed = o.state.events(o.from + 1).filter((event) => event.seq > o.from);
      const newest = o.snapshot;
      const gap = missed.length > 0 && missed[0]!.seq !== o.from + 1;
      const known = o.state.events(Math.max(0, o.from)).some((event) => event.seq >= o.from) || o.from === 0;
      if (missed.length > REPLAY_MAX || gap || !known) {
        const fresh = newest();
        last = fresh.seq;
        send('snapshot', fresh, fresh.seq);
      }
      for (const event of missed) pass(event);
      replaying = false;
      for (const event of early) pass(event);
    },
    cancel: () => close(),
  }, new ByteLengthQueuingStrategy({ highWaterMark: 64_000 }));
}
