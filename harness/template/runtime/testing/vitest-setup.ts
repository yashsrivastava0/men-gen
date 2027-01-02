/**
 * Said of a call test that fails before it acts on the app (no call, no step of the clock): the data it starts from lacks
 * what it looks for, so no handler can make it pass. The verdict stays a failure; only the reason is added.
 */
import { afterEach, beforeEach } from 'vitest';
import { acted } from './calls';

let before = { ...acted };
beforeEach(() => { before = { ...acted }; });
afterEach(({ task }) => {
  if (task.result?.state !== 'fail') return;
  // a world of its own counts for this test alone; one shared by the file counts for the whole file
  const own = acted.worlds > before.worlds;
  const still = own ? acted.acts === before.acts : acted.worlds > 0 && acted.acts === 0;
  if (still) throw new Error('error no_call: the test stopped before it called anything, so no handler can make it pass. Its starting data lacks what it looks for: the test must bring its own rows, in world.load or startCalls({ base, now, rows }).');
});
