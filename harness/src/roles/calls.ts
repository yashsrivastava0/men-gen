/** Writes one handler for each call of one area. */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, WRITE } from './groups.ts';

export const calls: RoleDefinition = {
  name: 'calls',
  tools: ['read', 'grep', ...WRITE, 'check', 'request', ...END],
  lease: (task) => (task.area ? [`shared/calls/${task.area}/`] : []),
  noRead: () => [],
  mayReadInputs: false,
  copyHasTests: true, // the call tests in reach run in `check`
  skills: ['write-a-handler'],
};
