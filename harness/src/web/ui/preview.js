/** The running app in one or two phone frames, and "point at something" (design 8.4, 8.5). */
import { byId, draw, el } from './dom.js';
import { setPicked, showFile } from './chat.js';
import { drawPhone, phonePanel } from './phone.js';
import { get, now } from './state.js';

let phones = 1;
let pointing = false;
let onPhone = false;

/** @param {any} s @param {(view: string) => void} show */
export function drawPreview(s, show) {
  const { url, version } = s.preview;
  draw(byId('view-try'), [url, version, phones, pointing, onPhone], () => {
    if (!url) return [el('p', { class: 'empty' }, 'The app appears here as soon as its empty screens run.')];
    const second = new URL(url);
    second.searchParams.set('phone', '2');
    const frame = (/** @type {string} */ src, /** @type {string} */ name) => el('figure', { class: 'phone' },
      el('iframe', { src, title: name, sandbox: 'allow-scripts allow-same-origin allow-forms', onload: point }), el('figcaption', {}, name));
    return [
      el('div', { class: 'tools' },
        el('button', { 'data-key': 'point', 'aria-pressed': String(pointing), onclick: () => { pointing = !pointing; redraw(show); point(); } }, pointing ? 'Tap an element in the app' : 'Point at something'),
        el('button', { 'data-key': 'two', 'aria-pressed': String(phones === 2), onclick: () => { phones = phones === 2 ? 1 : 2; redraw(show); } }, 'Two phones'),
        el('button', { 'data-key': 'phone', 'aria-pressed': String(onPhone), onclick: () => { onPhone = !onPhone; redraw(show); if (onPhone) drawPhone(); } }, 'On my phone'),
        el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Open in its own window')),
      onPhone && phonePanel(),
      el('div', { class: 'phones' }, frame(url, phones === 2 ? 'First phone' : `Version ${version}`), phones === 2 && frame(second.href, 'Second phone')),
      el('p', { class: 'quiet' }, 'This is the browser. Glass effects, gradients, maps, vibration, the keyboard and pull-to-refresh differ on a phone.'),
    ].filter(Boolean).map((n) => /** @type {Node} */ (n));
  });
}
/** @param {(view: string) => void} show */
const redraw = (show) => drawPreview(now.snapshot, show);

function point() {
  for (const frame of document.querySelectorAll('iframe')) frame.contentWindow?.postMessage({ type: 'mde:pick', on: pointing }, new URL(frame.src).origin);
}

/** What the app says is data: only from our own frame, only a screen we know, shown as text.
 * @param {(view: string) => void} show */
export function listenToPreview(show) {
  addEventListener('message', (e) => {
    const frame = [...document.querySelectorAll('iframe')].find((f) => f.contentWindow === e.source);
    if (!frame || e.origin !== new URL(frame.src).origin || e.data?.type !== 'mde:picked') return;
    const { screen, element } = e.data;
    if (typeof screen !== 'string' || typeof element !== 'string' || element.length > 200) return;
    if (!now.snapshot.tiles.some((/** @type {any} */ t) => t.screen === screen)) return;
    pointing = false;
    const at = { screen, element };
    setPicked(at);
    get(`/api/element?screen=${encodeURIComponent(screen)}&element=${encodeURIComponent(element)}`)
      .then((found) => found.file && showFile(at, `${found.file}, line ${found.line}`)).catch(() => undefined);
    redraw(show);
    point();
    show('talk');
    byId('wish').focus();
  });
}
