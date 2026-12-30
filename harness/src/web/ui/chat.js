/** The conversation: wishes in, answers out. A tapped element goes with the wish. */
import { byId, draw, el } from './dom.js';
import { act } from './state.js';
import { time } from './words.js';

/** @type {{ screen: string, element: string } | null} */ let picked = null;

export function buildChat() {
  const input = /** @type {HTMLTextAreaElement} */ (el('textarea', { id: 'wish', rows: '3', placeholder: 'What should change?', 'aria-label': 'Your wish' }));
  input.value = sessionStorage.getItem('wish') ?? '';
  input.addEventListener('input', () => sessionStorage.setItem('wish', input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      /** @type {HTMLFormElement} */ (input.form).requestSubmit();
    }
  });
  const send = el('button', { class: 'main', type: 'submit' }, 'Send');
  const submit = async (/** @type {Event} */ e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    if (await act({ do: 'wish', text, ...(picked ? { screen: picked.screen, element: picked.element } : {}) }, send)) {
      input.value = '';
      sessionStorage.removeItem('wish');
      setPicked(null);
    }
  };
  byId('talk').replaceChildren(el('h2', {}, 'Conversation'), el('ol', { id: 'messages', class: 'messages', 'aria-live': 'polite' }),
    el('form', { class: 'wish', onsubmit: submit }, el('div', { id: 'picked' }), input, el('p', { class: 'actions' }, send, el('span', { class: 'quiet' }, 'Enter sends, Shift and Enter makes a new line'))));
}
/** @param {{ screen: string, element: string } | null} at @param {string} [where] the file that draws it */
export function setPicked(at, where = '') {
  picked = at;
  byId('picked').replaceChildren(...(at ? [el('p', { class: 'chip' }, `About ${at.element || at.screen} on ${at.screen}`, where && el('code', {}, where), el('button', { type: 'button', 'aria-label': 'Do not point at this', onclick: () => setPicked(null) }, 'Remove'))] : []));
}
/** The file came later: shown only if the same element is still pointed at.
 * @param {{ screen: string, element: string }} at @param {string} where */
export function showFile(at, where) {
  if (picked === at) setPicked(at, where);
}
/** @param {any} state */
export function drawChat(state) {
  const box = byId('messages');
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  draw(box, [state.chat, state.snapshot.changes], () => {
    const rows = state.chat.map((/** @type {any} */ m) => el('li', { class: `from-${m.from}` }, el('p', {}, m.text), el('time', {}, time(m.at))));
    const open = state.snapshot.changes.filter((/** @type {any} */ c) => !['done', 'cancelled'].includes(c.status));
    rows.push(...open.map((/** @type {any} */ c) => el('li', { class: 'change' }, el('p', {}, el('b', {}, c.status), ` ${c.say || c.wish}`))));
    rows.push(...state.snapshot.changes.filter((/** @type {any} */ c) => c.look && !c.look.decided).map(lookCard));
    return rows.length ? rows : [el('li', { class: 'quiet' }, 'Say what you want to change, as soon as you can try the app. Until then, watch the screens.')];
  });
  if (atEnd) box.scrollTop = box.scrollHeight;
}
/** A change of looks: before and after, and the user decides, because no test proves a look.
 * @param {any} c */
function lookCard(c) {
  const { before, after, changed, size, can_undo: canUndo } = c.look;
  const picture = (/** @type {string} */ src, /** @type {string} */ name) => el('figure', {}, el('img', { src, alt: `${name} the change` }), el('figcaption', {}, name));
  const say = (/** @type {'keep' | 'undo'} */ what) => (/** @type {any} */ e) => act({ do: what, change: c.id }, e.currentTarget);
  return el('li', { class: 'look' }, el('p', {}, el('b', {}, c.wish)), el('p', {}, 'No test proves a look. Compare, then keep it or undo it.'),
    before && after ? el('div', { class: 'pair' }, picture(before, 'Before'), picture(after, 'After')) : el('p', { class: 'quiet' }, 'No pictures could be taken. Please look at the app.'),
    changed === false && el('p', { class: 'quiet' }, 'I saw no difference on the screens I compared.'),
    size && el('p', { class: 'quiet' }, `What you pointed at: ${size.before} before, ${size.after} after.`),
    el('p', { class: 'actions' }, el('button', { class: 'main', 'data-key': `keep-${c.id}`, onclick: say('keep') }, 'Keep'),
      canUndo ? el('button', { 'data-key': `undo-${c.id}`, onclick: say('undo') }, 'Undo') : el('span', { class: 'quiet' }, 'There is a newer version since: say what to change.')));
}
