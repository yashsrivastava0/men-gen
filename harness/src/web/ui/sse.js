/** Live events. After a break it goes on from the last number it saw; a restarted harness means a new page. */
import { get, now, setState } from './state.js';

let last = 0;
let wait = 1000;
let refreshing = false;
let again = false;

/** Events say that something changed; the snapshot says what is true now. */
async function refresh() {
  if (refreshing) {
    again = true;
    return;
  }
  refreshing = true;
  try {
    setState(await get('/api/snapshot'));
  } catch {
    // the stream notices the break and connects again
  }
  setTimeout(() => {
    refreshing = false;
    if (again) {
      again = false;
      refresh();
    }
  }, 250);
}

/** @param {(online: boolean) => void} onLine */
export async function connect(onLine) {
  try {
    if (!now) {
      setState(await get('/api/snapshot'));
      last = now.seq;
    }
  } catch {
    onLine(false);
    setTimeout(() => connect(onLine), again_after());
    return;
  }
  const stream = new EventSource(`/api/events?from=${last}`);
  stream.addEventListener('hello', (e) => {
    if (JSON.parse(e.data).boot !== now.boot) location.reload();
    wait = 1000;
    onLine(true);
    refresh();
  });
  stream.addEventListener('change', (e) => {
    const event = JSON.parse(e.data);
    if (event.seq <= last) return;
    last = event.seq;
    refresh();
    document.dispatchEvent(new CustomEvent('harness-event', { detail: event }));
  });
  stream.addEventListener('snapshot', (e) => {
    const fresh = JSON.parse(e.data);
    last = fresh.seq;
    setState(fresh);
  });
  stream.addEventListener('error', () => {
    stream.close();
    onLine(false);
    setTimeout(() => connect(onLine), again_after());
  });
}

function again_after() {
  const ms = wait * (0.8 + Math.random() * 0.4);
  wait = Math.min(30_000, wait * 2);
  return ms;
}
