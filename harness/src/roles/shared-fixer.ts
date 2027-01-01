/** Changes shared parts for every waiting request of one area: look or behaviour. */
import type { RoleDefinition } from '../contracts/index.ts';
import { DEEP, END, READ, SEE, WRITE } from './groups.ts';

export const sharedFixer: RoleDefinition = {
  name: 'shared-fixer',
  tools: [...READ, ...WRITE, 'check', 'model_op', ...SEE, ...DEEP, ...END],
  lease: (task) => (task.area === 'look'
    ? ['frontend/kit/', 'frontend/theme/']
    : ['shared/calls/', 'shared/demo/', 'shared/rules/']),
  noRead: () => [],
  mayReadInputs: false,
  copyHasTests: true,
  // pasted: repairing the shared parts of screens; a request about the rest opens its skill (C5)
  skills: ['repair-a-fault', 'build-the-kit', 'depth', 'uniwind-and-base'],
  listed: ['write-a-handler', 'write-rules', 'demo-data', 'motion', 'skia-and-effects', 'touch-and-motion', 'smooth-lists'],
};
