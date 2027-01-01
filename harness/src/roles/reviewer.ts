/** Judges the running app by looking and tapping. Sees no code, no test result, no worker's note. */
import type { RoleDefinition } from '../contracts/index.ts';

export const reviewer: RoleDefinition = {
  name: 'reviewer',
  tools: ['read', 'look', 'tap', 'report', 'done'],
  lease: () => [],
  noRead: () => ['app/', 'backend/', 'frontend/', 'runtime/', 'shared/', 'spec/', 'tests/'],
  mayReadInputs: true,
  copyHasTests: false,
  skills: ['review-a-screen', 'layout', 'journeys'],
  listed: ['no-slop'],
};
