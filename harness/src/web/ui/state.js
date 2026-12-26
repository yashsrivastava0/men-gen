/** The one copy of the server's state in the page, and the calls to the server. */
import { toast } from './dom.js';

/** @type {any} */ export let now = null;
/** @type {Set<(state: any) => void>} */ const listeners = new Set();
const token = document.querySelector('meta[name="harness-token"]')?.getAttribute('content') ?? '';

/** @param {any} next */
export function setState(next) {
  if (now && next.boot === now.boot && next.seq < now.seq) return;
  now = next;
  for (const fn of listeners) fn(next);
}
/** @param {(state: any) => void} fn */
export function onState(fn) {
  listeners.add(fn);
}
/** @param {string} path @returns {Promise<any>} */
export async function get(path) {
  const answer = await fetch(path);
  return answer.json();
}

/** One click, one action: the button is off until the answer is there.
 * @param {Record<string, unknown>} action @param {HTMLElement | null} [button] @returns {Promise<boolean>} */
export async function act(action, button = null) {
  button?.setAttribute('disabled', '');
  try {
    const answer = await fetch('/api/act', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-harness-token': token },
      body: JSON.stringify({ actionId: crypto.randomUUID(), action }),
    });
    const { ok, say } = await answer.json();
    toast(say);
    return ok;
  } catch {
    toast('The harness does not answer. Is it still running?');
    return false;
  } finally {
    button?.removeAttribute('disabled');
  }
}
