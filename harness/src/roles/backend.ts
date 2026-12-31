/** Moves one area onto the real database and its files. */
import type { RoleDefinition } from '../contracts/index.ts';
import { DEEP, END, READ, SEE, WRITE, namedPaths } from './groups.ts';

export const backend: RoleDefinition = {
  name: 'backend',
  tools: [...READ, ...WRITE, 'check', 'request', ...SEE, ...DEEP, ...END],
  // a repair of the join names its own folders (`brief.paths`), screens included
  lease: (task) => (namedPaths(task).length ? namedPaths(task) : task.area ? [`backend/${task.area}/`] : []),
  noRead: () => [],
  mayReadInputs: false,
  copyHasTests: true, // the same call tests run on both stores
  skills: ['backend-area', 'joining', 'write-a-handler', 'repair-a-fault'],
};
