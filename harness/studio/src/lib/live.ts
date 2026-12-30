/**
 * The one copy of what the harness says is true now (/api/snapshot), kept fresh by the live events
 * (/api/events), and the short note after a button (toast).
 */
import { create } from 'zustand';
import { type Envelope, getJson, postAct, queries, type UserAction } from './api.ts';

interface Live {
  envelope: Envelope | null;
  /** false while the connection to the harness is gone */
  online: boolean;
  /** what the last button answered; gone after a few seconds */
  toast: { say: string; ok: boolean; at: number } | null;
}

export const useLive = create<Live>(() => ({ envelope: null, online: true, toast: null }));

let toastTimer = 0;
export function say(text: string, ok = true): void {
  window.clearTimeout(toastTimer);
  useLive.setState({ toast: { say: text, ok, at: Date.now() } });
  toastTimer = window.setTimeout(() => useLive.setState({ toast: null }), 6000);
}

/** Presses a button of the harness and says what it answered. */
export async function act(action: UserAction | Record<string, unknown>): Promise<boolean> {
  const answer = await postAct(action);
  say(answer.say, answer.ok);
  return answer.ok;
}

function put(next: Envelope): void {
  const now = useLive.getState().envelope;
  if (now && next.boot === now.boot && next.seq < now.seq) return;
  useLive.setState({ envelope: next });
}

let refreshing = false;
let again = false;
async function refresh(): Promise<void> {
  if (refreshing) {
    again = true;
    return;
  }
  refreshing = true;
  try {
    put(await getJson<Envelope>('/api/snapshot'));
    // files, faults and logs follow the same events
    void queries.invalidateQueries({ predicate: (q) => ['files', 'faults', 'logs', 'screen'].includes(String(q.queryKey[0])) });
  } catch {
    // the stream notices the break and connects again
  }
  window.setTimeout(() => {
    refreshing = false;
    if (again) {
      again = false;
      void refresh();
    }
  }, 300);
}

let last = 0;
let wait = 1000;
let started = false;

/** Call once. After a break it goes on from the last number; a restarted harness means a new page. */
export function connect(): void {
  if (started) return;
  started = true;
  void open();
}

async function open(): Promise<void> {
  const later = () => {
    useLive.setState({ online: false });
    window.setTimeout(() => void open(), wait);
    wait = Math.min(30_000, wait * 2);
  };
  try {
    if (!useLive.getState().envelope) {
      const first = await getJson<Envelope>('/api/snapshot');
      put(first);
      last = first.seq;
    }
  } catch {
    later();
    return;
  }
  const stream = new EventSource(`/api/events?from=${last}`);
  stream.addEventListener('hello', (e) => {
    if ((JSON.parse(e.data) as { boot: string }).boot !== useLive.getState().envelope?.boot) location.reload();
    wait = 1000;
    useLive.setState({ online: true });
    void refresh();
  });
  stream.addEventListener('change', (e) => {
    const event = JSON.parse(e.data) as { seq: number };
    if (event.seq <= last) return;
    last = event.seq;
    void refresh();
  });
  stream.addEventListener('snapshot', (e) => {
    const fresh = JSON.parse(e.data) as Envelope;
    last = fresh.seq;
    put(fresh);
  });
  stream.addEventListener('error', () => {
    stream.close();
    later();
  });
}
