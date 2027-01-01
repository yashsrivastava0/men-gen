/** "On my phone": the link to type on the phone, and the phone build and tests (design 8.4). */
import { draw, el } from './dom.js';
import { act, read } from './state.js';

const box = el('section', { class: 'phone-panel', 'aria-label': 'On my phone' });
let timer = 0;

/** The one panel; it keeps what it shows while the rest of the view is drawn again. */
export function phonePanel() {
  return box;
}
/** @param {Record<string, unknown>} action @param {any} button */
async function ask(action, button) {
  await act(action, button);
  await drawPhone();
}
const WORDS = { pass: 'passed', fail: 'failed', 'did-not-run': 'did not run' };

export async function drawPhone() {
  const p = await read('/api/phone');
  clearTimeout(timer);
  if (!p) return;
  if (p.test?.running) timer = setTimeout(drawPhone, 2000);
  /** @param {string} label @param {Record<string, unknown>} action @param {boolean} [main] */
  const button = (label, action, main = false) => el('button', { 'data-key': label, class: main ? 'main' : null, onclick: (/** @type {any} */ e) => ask(action, e.currentTarget) }, label);
  /** @param {string} name @param {string} say */
  const code = (name, say) => el('figure', {}, el('img', { src: `/api/phone/qr/${name}?link=${encodeURIComponent(p.link.url)}`, alt: say, width: '200', height: '200' }), el('figcaption', {}, say));
  /** @param {string} name @param {any} r */
  const result = (name, r) => r && el('p', {}, el('b', {}, `${name} ${WORDS[/** @type {keyof typeof WORDS} */ (r.verdict)]}. `), r.say);
  draw(box, p, () => [
    el('h3', {}, 'On my phone'),
    !p.available && el('p', { class: 'quiet' }, p.say),
    p.link && el('p', { class: 'phone-link' }, el('a', { href: p.link.url, target: '_blank', rel: 'noopener noreferrer' }, p.link.url)),
    p.link && el('p', {}, p.link.say),
    p.link && el('div', { class: 'codes' }, code('web.svg', 'Scan with the camera: the app opens in the phone’s browser.'), code('app.svg', 'Scan this one when our development build is installed.')),
    p.link && el('p', { class: 'quiet' }, 'Expo Go cannot open this app. With our development build installed, this link opens it: ', el('code', {}, p.link.app)),
    p.available && el('p', { class: 'actions' }, p.link ? button('Turn the link off', { do: 'phone', on: false }) : button('Show the link for my phone', { do: 'phone', on: true }, true),
      !p.test?.running && button('Build and test on iPhone', { do: 'phone-test', platform: 'ios' }), !p.test?.running && button('Build and test on Android', { do: 'phone-test', platform: 'android' })),
    p.test?.running && el('p', {}, `Building for ${p.test.platform}. This can take many minutes.`),
    result('The phone build', p.test?.build),
    result('The phone tests', p.test?.flows),
    result('The phone pictures', p.test?.shots),
  ].filter(Boolean).map((n) => /** @type {Node} */ (n)));
}
