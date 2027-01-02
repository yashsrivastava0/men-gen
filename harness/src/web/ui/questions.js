/** "Your turn": everything the build waits for, one line of reason and the buttons that answer it. */
import { byId, draw, el } from './dom.js';
import { act } from './state.js';

/** Approvals are questions with a fixed ID; their first option is the yes. @type {Record<string, (s: any) => string>} */
const APPROVALS = {
  examples: () => 'Every other screen will follow these examples. Later, colours are cheap to change, shapes are not.',
  preview1: (s) => `This is ${s.build.app_version}. Try it, say what to change, or go on. The honest report lists what was not checked.`,
  preview2: (s) => `This is ${s.build.app_version} with the real database.`,
};

/** @param {any} s @param {any} intake @param {(view: string) => void} show @returns {boolean} */
export function drawTurn(s, intake, show) {
  const open = s.questions.filter((/** @type {any} */ q) => q.answer === null);
  const asked = new Set(open.map((/** @type {any} */ q) => q.task));
  const stuck = s.tasks.filter((/** @type {any} */ t) => t.status === 'blocked' && !asked.has(t.id));
  const blocked = s.build.phase === '0' && intake?.result === 'blocked' ? intake.blockers : [];
  const box = byId('turn');
  const any = open.length + stuck.length + blocked.length > 0;
  box.hidden = !any;
  draw(box, [open, stuck, blocked, s.build.app_version], () => [
    el('h2', {}, 'Your turn'),
    el('div', { class: 'asks' },
      ...blocked.map((/** @type {any} */ b) => el('div', { class: 'ask' }, el('p', {}, b.say), b.do && el('p', { class: 'quiet' }, b.do))),
      ...open.map((/** @type {any} */ q) => question(q, s, show)),
      ...stuck.map((/** @type {any} */ t) => el('div', { class: 'ask' }, el('p', {}, `${t.title} is stuck.`), t.why && el('p', { class: 'quiet' }, t.why), el('p', { class: 'actions' },
        button('Try again', { do: 'retry', task: t.id }, true), button('Leave as placeholder', { do: 'placeholder', task: t.id }))))),
  ]);
  return any;
}
/** @param {string} label @param {Record<string, unknown>} action @param {boolean} [main] */
const button = (label, action, main = false) => el('button', { class: main ? 'main' : null, onclick: (/** @type {any} */ e) => act(action, e.currentTarget) }, label);

/** @param {any} q @param {any} s @param {(view: string) => void} show */
function question(q, s, show) {
  const more = APPROVALS[q.id.split(':')[0]]; // a second look asks as examples:2
  const look = q.id.split(':')[0] === 'examples'; // the words typed here go to the art director
  const hint = look ? 'What should look different? Colours, corners, spacing' : 'Or in your own words';
  const own = /** @type {HTMLInputElement} */ (el('input', { type: 'text', 'data-key': `own-${q.id}`, 'aria-label': hint, placeholder: hint }));
  const send = (/** @type {Event} */ e) => {
    e.preventDefault();
    if (own.value.trim()) act({ do: 'answer', question: q.id, text: own.value.trim() });
  };
  const held = q.id.split(':')[0] === 'held'; // a change on hold: one of its two buttons, nothing in own words
  const options = (look ? q.options.slice(0, 1) : q.options).map((/** @type {string} */ option, /** @type {number} */ i) => button(i === 0 && !more && !held ? `${option} (recommended)` : option, { do: 'answer', question: q.id, text: option }, i === 0));
  return el('div', { class: 'ask' }, el('p', {}, q.text), more && el('p', { class: 'quiet' }, more(s)),
    el('p', { class: 'actions' }, ...options, more && el('button', { onclick: () => show('try') }, 'Try it first'), more && el('button', { onclick: () => show('report') }, 'Read the honest report')),
    (look || (!more && !held)) && el('form', { class: 'own', onsubmit: send }, own, el('button', { type: 'submit' }, look ? 'Change the look' : 'Send')));
}
