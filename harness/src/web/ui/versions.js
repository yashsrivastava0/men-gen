/** Versions, what changed, and the way back. Going back is a new version. */
import { byId, draw, el } from './dom.js';
import { act, read } from './state.js';

/** @param {any} s */
export function drawVersions(s) {
  draw(byId('view-versions'), [s.versions, s.build.app_version], () => (s.versions.length ? [el('ol', { class: 'versions' }, ...[...s.versions].reverse().map((/** @type {any} */ v) => {
    const current = v.version === s.build.app_version;
    const more = el('div', {});
    return el('li', {}, el('h3', {}, v.version, current && el('span', { class: 'quiet' }, ' this is what you see')), el('p', {}, v.what), el('p', { class: 'quiet' }, new Date(v.at).toLocaleString()),
      el('p', { class: 'actions' }, !current && el('button', { onclick: () => more.replaceChildren(goBack(v.version, more)) }, 'Go back to this'), el('button', { onclick: () => compare(v.version, more) }, 'Changed files')), more);
  }))] : [el('p', { class: 'empty' }, 'The first version is made when you can try the app.')]));
}
/** @param {string} version @param {HTMLElement} box */
function goBack(version, box) {
  const go = (/** @type {string} */ data) => async (/** @type {any} */ e) => {
    if (await act({ do: 'restore', version, data }, e.currentTarget)) box.replaceChildren();
  };
  return el('div', { class: 'ask' }, el('p', {}, `Go back to ${version}? It becomes a new version, nothing is lost. What about data added since then?`), el('p', { class: 'actions' },
    el('button', { class: 'main', onclick: go('keep') }, 'Keep what I added (recommended)'), el('button', { onclick: go('that-day') }, 'Go back to that day\'s data'), el('button', { onclick: () => box.replaceChildren() }, 'Cancel')));
}
/** @param {string} version @param {HTMLElement} box */
async function compare(version, box) {
  const d = await read(`/api/diff/${encodeURIComponent(version)}`);
  if (!d) return;
  box.replaceChildren(d.ok ? el('details', { open: true }, el('summary', {}, `${d.files.length} files since the version before`),
    el('ul', { class: 'rows' }, ...d.files.map((/** @type {any} */ f) => el('li', {}, `${f.path}  +${f.added} -${f.removed}`))), el('pre', { tabindex: '0' }, d.patch)) : el('p', {}, d.say));
}
