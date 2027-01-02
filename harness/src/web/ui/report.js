/** The honest report: what works, what does not, what nobody has checked. */
import { byId, draw, el } from './dom.js';
import { act, read } from './state.js';

export async function drawReport() {
  const r = await read('/api/report');
  if (!r?.tests) return;
  /** @param {string} title @param {any[]} items @param {(x: any) => Node | string} [row] */
  const list = (title, items, row = (x) => x) => (items.length ? el('section', {}, el('h3', {}, title), el('ul', { class: 'rows' }, ...items.map((x) => el('li', {}, row(x))))) : null);
  draw(byId('view-report'), r, () => [
    el('h2', {}, `What is true about ${r.version}`),
    r.unproven?.length && el('p', { class: 'note' }, `Not proven by tests: ${r.unproven.join(', ')}.`),
    ...(r.failing ?? []).map((/** @type {string} */ text) => el('p', { class: 'note' }, `Not right yet: ${text}.`)),
    r.practice && el('p', { class: 'note' }, 'Made by the practice model: no real AI, no cost. It shows how a build runs, not how good an app is.'),
    r.stand_in && el('p', { class: 'note' }, 'The book is a stand-in, not one you approved.'),
    r.minimum.reached === false && el('p', { class: 'note' }, `Fewer checks passed than your minimum of ${Math.round(r.minimum.share * 100)}%.`),
    r.never_on_a_phone && el('p', { class: 'note' }, 'Never run on a phone.'),
    el('dl', { class: 'figures' }, ...[['Screens done', `${r.screens.done} of ${r.screens.total}`], ['Checks passed', r.tests.passed], ['Failed', r.tests.failed], ['Not run', r.tests.not_run], ['Could not run', r.tests.blocked], ['Unsteady', r.tests.unsteady], ['Old results', r.tests.stale]]
      .map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value)))),
    bookOf(r.book),
    list('Placeholders', r.screens.placeholders, (p) => el('span', {}, `${p.title}: ${p.why} `, p.task && el('button', { onclick: (/** @type {any} */ e) => act({ do: 'retry', task: p.task }, e.currentTarget) }, 'Try again'))),
    list('Works, but with less than planned', r.screens.degraded),
    list('Not fixed', r.faults, (f) => `${f.screen ?? 'Whole app'}: ${f.message}`),
    list('Side by side', r.side_by_side, (f) => `${f.screen}: ${f.note}`),
    list('Nobody has checked', r.not_checked), list('What was assumed', r.assumed), list('Open questions', r.open_questions), list('Gaps in the book', r.gaps), list('Imitated in this preview', r.faked),
  ].filter(Boolean));
}

const STATES = [['proven', 'Proven'], ['failed', 'Failed'], ['not_run', 'Not run'], ['unsteady', 'Unsteady'], ['old', 'Old results']];

/** How many lines of the book are proven, failed or not run, and which. A line with no result is "not run".
 * @param {any} book */
function bookOf(book) {
  if (!book.listed) return el('section', {}, el('h3', {}, 'Lines of the book'), el('p', { class: 'note' }, `Not counted: ${book.why}. No line is proven by this report.`));
  const shown = STATES.filter(([state = '']) => state === 'proven' || state === 'failed' || state === 'not_run' || book[state]);
  return el('section', {}, el('h3', {}, `Lines of the book: ${book.total}`),
    el('dl', { class: 'figures' }, ...shown.map(([state = '', name]) => el('div', { class: `book-${state}` }, el('dt', {}, name), el('dd', {}, book[state])))),
    ...shown.filter(([state = '']) => book[state]).map(([state, name]) => el('details', { 'data-state': state, open: state === 'failed' }, el('summary', {}, `${name}: which lines`),
      el('ul', { class: 'rows' }, ...book.lines.filter((/** @type {any} */ l) => l.state === state).map((/** @type {any} */ l) => el('li', {}, el('b', {}, l.item), ` ${l.text}`))))),
    book.other.total ? el('p', { class: 'quiet' }, `Other things the book names (states, parts, buttons, failures, jumps, moments): ${book.other.proven} proven, ${book.other.failed} failed, ${book.other.not_run} not run, of ${book.other.total}.`) : null);
}
