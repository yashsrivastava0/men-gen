/** The owner's drawer: the last lines of the logs, filtered. Loaded only while it is open. */
import { byId, el } from './dom.js';
import { read } from './state.js';

export function buildLogs() {
  const drawer = /** @type {HTMLDetailsElement} */ (byId('logs'));
  const rows = el('pre', { tabindex: '0', 'aria-label': 'Log lines' });
  const select = (/** @type {string} */ name, /** @type {string[]} */ options) => el('select', { name, 'aria-label': name, onchange: load }, ...options.map((o) => el('option', { value: o }, o || `any ${name}`)));
  const form = el('form', { class: 'tools', onsubmit: (/** @type {Event} */ e) => { e.preventDefault(); load(); } },
    select('source', ['build', 'app']), select('kind', ['', 'model', 'tool', 'check', 'trial', 'publish', 'gate', 'decision', 'user', 'process', 'error']), select('result', ['', 'ok', 'pass', 'fail', 'did-not-run']),
    el('input', { name: 'contains', type: 'search', placeholder: 'Contains', 'aria-label': 'Contains' }), el('button', { type: 'submit' }, 'Show'));
  let timer = 0;
  async function load() {
    const q = new URLSearchParams([...new FormData(/** @type {HTMLFormElement} */ (form))].map(([k, v]) => [k, String(v)]).filter(([, v]) => v));
    const found = (await read(`/api/logs?${q}`))?.rows;
    if (!found) return;
    rows.textContent = found.length ? found.map((/** @type {any} */ { ts, kind, result, build, phase, seq, ...rest }) => `${String(ts ?? '').slice(11, 19)} ${kind ?? ''} ${result ?? ''} ${JSON.stringify(rest)}`).join('\n') : 'No lines.';
    rows.scrollTop = rows.scrollHeight;
  }
  byId('logs-body').replaceChildren(form, rows);
  drawer.addEventListener('toggle', () => drawer.open && load());
  document.addEventListener('harness-event', () => {
    if (!drawer.open) return;
    clearTimeout(timer);
    timer = window.setTimeout(load, 800);
  });
}
