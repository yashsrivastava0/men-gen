/** Plain words for phases and states (design 8.2). */

/** @type {Record<string, [string, string]>} short name, sentence */
export const PHASES = {
  0: ['Check', 'Checking your plan and this computer.'],
  1: ['Set up', 'Setting up. You can already click through the empty screens.'],
  '2a': ['Look and rules', 'Choosing the look and writing your rules.'],
  '2b': ['Parts', 'Building the pieces every screen uses.'],
  3: ['Examples', 'Making the example screens.'],
  4: ['Screens', 'Building your screens'],
  5: ['Whole app', 'Checking the whole app and fixing what I find.'],
  preview1: ['First try', 'Try your app.'],
  6: ['Changes', 'Making your change.'],
  7: ['Database', 'Adding the server and database.'],
  preview2: ['Second try', 'Try it with the real database.'],
};
/** @param {number} micro */
export const money = (micro) => `USD ${(micro / 1e6).toFixed(micro > 0 && micro < 1e5 ? 4 : 2)}`;
/** @param {string} iso */
export const time = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

/** @param {any} s */
export function sentence(s) {
  const b = s.build;
  const why = b.paused_because ? ` ${b.paused_because}` : '';
  if (b.status === 'paused') return `Paused.${why}`;
  if (b.status === 'stopping') return 'Stopping.';
  if (b.status === 'stopped') return `Stopped. What is published stays.${why}`;
  if (b.status === 'failed') return `The builder broke. Your app is safe.${why}`;
  if (b.status === 'needs_user' && b.phase !== 'preview1' && b.phase !== 'preview2') return b.paused_because || 'Waiting for you.';
  const open = s.honest?.unproven ?? [];
  if (b.status === 'finished') return `Finished.${open.length ? ` Not proven by tests: ${open.join(', ')}.` : ''} You can still ask for changes.`;
  if (b.phase === '4') return `Building your screens: ${s.tiles.filter((/** @type {any} */ t) => t.state === 'done').length} of ${s.tiles.length} done.`;
  return PHASES[b.phase]?.[1] ?? '';
}
