/** The wall: one frame for each screen, by group, with its live state and latest picture. */
import { byId, draw, el } from './dom.js';
import { act, read } from './state.js';

/** @param {any} s */
export function drawTiles(s) {
  const box = byId('view-screens');
  /** @type {Map<string, any[]>} */ const groups = new Map();
  for (const tile of s.tiles) groups.set(tile.group, [...(groups.get(tile.group) ?? []), tile]);
  // the wall is laid out once; after that only a tile that changed is drawn again
  draw(box, s.tiles.map((/** @type {any} */ t) => [t.screen, t.group]), () => (s.tiles.length ? [...groups].map(([name, tiles]) => el('section', { class: 'group' },
    el('h2', {}, name, el('span', { class: 'count', 'data-group': name })),
    el('ul', { class: 'wall' }, ...tiles.map((t) => el('li', { 'data-tile': t.screen })))))
    : [el('p', { class: 'empty' }, 'The screens appear here when the plan is read.')]));
  for (const count of box.querySelectorAll('[data-group]')) {
    const tiles = groups.get(count.getAttribute('data-group') ?? '') ?? [];
    count.textContent = `${tiles.filter((t) => t.state === 'done').length} of ${tiles.length}`;
  }
  for (const t of s.tiles) {
    const place = /** @type {HTMLElement | null} */ (box.querySelector(`[data-tile="${CSS.escape(t.screen)}"]`));
    if (place) drawTile(place, t);
  }
}
/** @param {HTMLElement} place @param {any} t */
function drawTile(place, t) {
  draw(place, [t.title], () => [el('button', { class: 'tile', 'data-key': t.screen, onclick: () => openScreen(t.screen) },
    el('span', { class: 'frame' }), el('span', { class: 'title' }, t.title), el('span', { class: 'state' }))]);
  const [button, frame, state] = ['.tile', '.frame', '.state'].map((name) => /** @type {HTMLElement} */ (place.querySelector(name)));
  if (!button || !frame || !state) return;
  button.className = `tile is-${t.state.replaceAll(' ', '-')}`;
  draw(frame, [t.shot, t.state === 'done'], () => [t.shot ? el('img', { src: t.shot, alt: '' }) : el('span', { class: 'none' }, t.screen)]);
  draw(state, t.state, () => [el('i', { class: 'mark', 'aria-hidden': 'true' }), document.createTextNode(t.state)]);
}

/** @param {string} id */
export async function openScreen(id) {
  const dialog = /** @type {HTMLDialogElement} */ (byId('detail'));
  const d = await read(`/api/screen/${encodeURIComponent(id)}`);
  if (!d?.screen) return;
  /** @param {string} title @param {any[]} items @param {(x: any) => Node} row */
  const list = (title, items, row) => (items?.length ? el('section', {}, el('h3', {}, title), el('ul', { class: 'rows' }, ...items.map(row))) : null);
  const stuck = d.task && ['blocked', 'failed', 'placeholder', 'needs_user'].includes(d.task.status);
  /** @param {string} url @param {string} where @param {string} caption */
  const picture = (url, where, caption) => el('figure', {}, el('img', { src: url, alt: `${where} picture of ${d.title}` }), el('figcaption', {}, caption));
  dialog.replaceChildren(
    el('header', {}, el('div', {}, el('h2', {}, d.title), el('p', { class: 'quiet' }, `${d.screen} · ${d.group} · ${d.state}`)),
      el('button', { onclick: () => dialog.close() }, 'Close')),
    el('div', { class: 'detail-body' },
      el('div', { class: 'shots' },
        el('div', {}, el('h3', {}, 'Browser'), ...(d.shots.length ? d.shots.slice(0, 6).map((/** @type {any} */ x) => picture(x.url, 'Browser', x.file))
          : [el('p', { class: 'quiet' }, 'No picture yet.')])),
        el('div', {}, el('h3', {}, 'Phone'), ...d.phone.pictures.map((/** @type {any} */ x) => picture(x.url, 'Phone', x.label)),
          d.phone.say && el('p', { class: 'quiet' }, d.phone.say))),
      el('div', {},
        d.sheet && el('p', { class: 'job' }, d.sheet.job),
        d.task?.say && el('p', {}, d.task.say),
        stuck && el('p', { class: 'actions' },
          el('button', { class: 'main', onclick: (/** @type {any} */ e) => act({ do: 'retry', task: d.task.id }, e.currentTarget) }, 'Try again'),
          d.task.status !== 'placeholder' && el('button', { onclick: (/** @type {any} */ e) => act({ do: 'placeholder', task: d.task.id }, e.currentTarget) }, 'Leave as placeholder')),
        d.task && !stuck && !['done', 'cancelled'].includes(d.task.status) && el('p', { class: 'actions' }, el('button', { onclick: (/** @type {any} */ e) => act({ do: 'cancel', task: d.task.id }, e.currentTarget) }, 'Cancel this screen')),
        list('Faults', d.faults, (f) => el('li', {}, el('b', {}, f.status), ` ${f.message}`)),
        list('Checklist', d.checklist, (r) => el('li', { class: `row is-${r.state}` }, el('b', {}, r.state), ` ${r.text}`, r.message && el('span', { class: 'quiet' }, ` ${r.message}`))),
        list('Review', d.findings, (f) => el('li', {}, el('b', {}, f.status), ` ${f.note}`)),
        list('On this screen', d.sheet?.parts, (p) => el('li', {}, p.text)),
        list('What one can do', d.sheet?.actions, (a) => el('li', {}, a.text)))));
  dialog.showModal();
}
