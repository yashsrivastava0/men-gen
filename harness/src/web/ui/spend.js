/** Money: spent, the limit, and raising it. Also pause, resume and stop. */
import { byId, draw, el } from './dom.js';
import { act } from './state.js';
import { money } from './words.js';

/** @param {any} s */
export function drawSpend(s) {
  // `--max-usd` of the command in the terminal comes first; it is raised there, with a new amount
  const ofCommand = s.run_stops_at_micro_usd !== undefined;
  const limit = s.run_stops_at_micro_usd ?? s.budget_micro_usd;
  draw(byId('spend'), [s.spent_micro_usd, limit], () => {
    const form = el('form', { class: 'raise', hidden: true, onsubmit: async (/** @type {any} */ e) => {
      e.preventDefault();
      const usd = Number(new FormData(e.currentTarget).get('usd'));
      if (usd > 0 && await act({ do: 'raise-budget', build: Math.round(usd * 1e6) })) form.hidden = true;
    } }, el('label', {}, 'New limit in USD ', el('input', { name: 'usd', type: 'number', min: '1', max: '10000', step: '1', value: Math.ceil(s.budget_micro_usd / 1e6) + 10 })), el('button', { class: 'main', type: 'submit' }, 'Raise'));
    return [el('span', {}, `${money(s.spent_micro_usd)} of ${money(limit)}`),
      el('progress', { max: limit, value: s.spent_micro_usd, 'aria-label': 'Money spent of the limit' }),
      !ofCommand && el('button', { class: 'plain', onclick: () => { form.hidden = !form.hidden; form.querySelector('input')?.focus(); } }, 'Raise limit'), form].filter(Boolean);
  });
}
/** @param {any} s */
export function drawControls(s) {
  const status = s.build.status;
  const backend = s.build.phase === '6' && s.build.store === 'memory' && !s.build.approvals.preview1;
  draw(byId('controls'), [status, backend], () => {
    const b = (/** @type {string} */ label, /** @type {string} */ what, main = false) => el('button', { 'data-key': what, class: main ? 'main' : null, onclick: (/** @type {any} */ e) => act({ do: what }, e.currentTarget) }, label);
    if (status === 'finished') return [];
    if (['paused', 'stopped', 'failed'].includes(status)) return [b('Resume', 'resume', true)];
    return [backend && b('Build the backend', 'build-backend', true), b('Pause', 'pause'), b('Stop', 'stop')].filter(Boolean);
  });
}
