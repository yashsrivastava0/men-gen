/** The honest report: what works, what does not, what nobody has checked. */
import { byId, draw, el } from './dom.js';
import { act, get } from './state.js';

export async function drawReport() {
  const r = await get('/api/report');
  if (!r.tests) return;
  /** @param {string} title @param {any[]} items @param {(x: any) => Node | string} [row] */
  const list = (title, items, row = (x) => x) => (items.length ? el('section', {}, el('h3', {}, title), el('ul', { class: 'rows' }, ...items.map((x) => el('li', {}, row(x))))) : null);
  draw(byId('view-report'), r, () => [
    el('h2', {}, `What is true about ${r.version}`),
    r.practice && el('p', { class: 'note' }, 'Made by the practice model: no real AI, no cost. It shows how a build runs, not how good an app is.'),
    r.stand_in && el('p', { class: 'note' }, 'The book is a stand-in, not one you approved.'),
    r.minimum.reached === false && el('p', { class: 'note' }, `Fewer checks passed than your minimum of ${Math.round(r.minimum.share * 100)}%.`),
    r.never_on_a_phone && el('p', { class: 'note' }, 'Never run on a phone.'),
    el('dl', { class: 'figures' }, ...[['Screens done', `${r.screens.done} of ${r.screens.total}`], ['Checks passed', r.tests.passed], ['Failed', r.tests.failed], ['Not run', r.tests.not_run], ['Could not run', r.tests.blocked], ['Unsteady', r.tests.unsteady], ['Old results', r.tests.stale]]
      .map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value)))),
    list('Placeholders', r.screens.placeholders, (p) => el('span', {}, `${p.title}: ${p.why} `, p.task && el('button', { onclick: (/** @type {any} */ e) => act({ do: 'retry', task: p.task }, e.currentTarget) }, 'Try again'))),
    list('Works, but with less than planned', r.screens.degraded),
    list('Not fixed', r.faults, (f) => `${f.screen ?? 'Whole app'}: ${f.message}`),
    list('Side by side', r.side_by_side, (f) => `${f.screen}: ${f.note}`),
    list('Nobody has checked', r.not_checked), list('What was assumed', r.assumed), list('Open questions', r.open_questions), list('Gaps in the book', r.gaps), list('Imitated in this preview', r.faked),
  ].filter(Boolean));
}
