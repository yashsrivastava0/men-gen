/** Starts the page: the views, the state, the live events. */
import { buildChat, drawChat } from './chat.js';
import { byId, draw, el } from './dom.js';
import { buildLogs } from './logs.js';
import { drawPreview, listenToPreview } from './preview.js';
import { drawTurn } from './questions.js';
import { drawReport } from './report.js';
import { drawControls, drawSpend } from './spend.js';
import { connect } from './sse.js';
import { now, onState } from './state.js';
import { drawTiles } from './tiles.js';
import { drawVersions } from './versions.js';
import { PHASES, offline, sentence } from './words.js';

const VIEWS = [['screens', 'Screens'], ['try', 'Try the app'], ['versions', 'Versions'], ['report', 'Honest report'], ['talk', 'Conversation']];
let view = 'screens';

/** @param {string} next */
function show(next) {
  view = next;
  document.body.dataset.view = next;
  for (const [name] of VIEWS) {
    const tab = byId(`tab-${name}`);
    tab.setAttribute('aria-selected', String(name === next));
    tab.tabIndex = name === next ? 0 : -1;
    if (name !== 'talk' && (next !== 'talk' || innerWidth < 900)) byId(`view-${name}`).hidden = name !== next;
  }
  if (next === 'report') drawReport();
}
const tabs = byId('tabs');
tabs.append(...VIEWS.map(([name = '', label]) => el('button', { id: `tab-${name}`, role: 'tab', 'aria-controls': name === 'talk' ? 'talk' : `view-${name}`, onclick: () => show(name) }, label)));
tabs.addEventListener('keydown', (e) => {
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  const list = VIEWS.map(([name]) => name).filter((name) => byId(`tab-${name}`).offsetParent);
  const next = list[(list.indexOf(view) + step + list.length) % list.length] ?? 'screens';
  show(next);
  byId(`tab-${next}`).focus();
});

buildChat();
buildLogs();
listenToPreview(show);
show('screens');
onState((state) => {
  const s = state.snapshot;
  byId('name').textContent = s.build.name;
  byId('mode').textContent = state.practice ? 'Practice model, no real AI, no cost' : 'Live: real AI, real cost';
  byId('sentence').textContent = sentence(s);
  draw(byId('phases'), s.phases, () => s.phases.map((/** @type {any} */ p) => el('li', { class: `is-${p.state}`, 'aria-current': p.state === 'running' ? 'step' : null }, PHASES[p.phase]?.[0] ?? p.name)));
  const turn = drawTurn(s, state.intake, show);
  document.title = `${turn ? 'Your turn: ' : ''}${s.build.name}`;
  drawSpend(s);
  drawControls(s);
  drawTiles(s);
  drawPreview(s, show);
  drawVersions(s);
  drawChat(state);
  if (view === 'report') drawReport();
});
let tries = 0;
connect((online) => {
  document.body.classList.toggle('offline', !online);
  tries = online ? 0 : tries + 1;
  if (!online) byId('sentence').textContent = offline(tries, now);
});
