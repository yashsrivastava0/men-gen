/** Proof `calls_pg`: stands in for runtime/testing/calls, so the app's call tests start the server on the database. */
import { appendFileSync } from 'node:fs';
import { expect } from 'vitest';
import { startCalls as start } from '../../../testing/calls';

export type { CallWorld } from '../../../testing/calls';

export const startCalls: typeof start = async (first, options = {}) => {
  const world = await start(first, { ...options, store: 'pg' });
  // the harness checks that every test file really came through here
  const marks = process.env.MDE_PROOF_MARKS;
  if (marks) appendFileSync(marks, `${expect.getState().testPath}\n`);
  return world;
};
