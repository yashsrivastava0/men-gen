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
  const reason = b.paused_because ?? '';
  const why = reason && !/^(Paused|Stopped)\.$/.test(reason) ? ` ${reason}` : '';
  // the page cannot do what the reason asks for: that is a command
  if (b.status === 'paused') return `Paused.${why}${/resume|--move-over/i.test(reason) ? '' : reason.startsWith('The budget is used up') ? ' Everything is saved. Raise the limit at the top, then press Resume.' : ' Press Resume to go on.'}`;
  if (b.status === 'stopping') return 'Stopping.';
  if (b.status === 'stopped') return `Stopped. What is published stays.${why} Press Resume to go on.`;
  if (b.status === 'failed') return `The builder broke. Your app is safe.${why} Press Resume to try again; the log at the bottom says what happened.`;
  if (b.status === 'needs_user' && b.phase !== 'preview1' && b.phase !== 'preview2') return b.paused_because || 'Waiting for you.';
  const open = s.honest?.unproven ?? [];
  const failing = (s.honest?.failing ?? []).map((/** @type {string} */ text) => ` ${text}.`).join('');
  if (b.status === 'finished') return `Finished.${open.length ? ` Not proven by tests: ${open.join(', ')}.` : ''}${failing} You can still ask for changes.`;
  if (b.phase === '4') return `Building your screens: ${s.tiles.filter((/** @type {any} */ t) => t.state === 'done').length} of ${s.tiles.length} done.`;
  return PHASES[b.phase]?.[1] ?? '';
}

/** The page lives longer than the command that serves it. After a few tries it is not a hiccup: then a person needs the command.
 * @param {number} tries @param {any} state the last state the page saw */
export function offline(tries, state) {
  const b = state?.snapshot.build;
  if (tries < 3 || !b) return 'The connection is gone. Trying again.';
  const command = `${state.practice ? '' : 'LLM_MODE=live '}node src/cli/main.ts ${b.status === 'finished' ? 'open' : 'resume'} ${b.app}`;
  return `The builder is not running any more. Everything it saved is safe. To go on, type this in a terminal, in the harness folder: ${command}`;
}
