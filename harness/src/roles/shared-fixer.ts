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
  skills: ['repair-a-fault', 'build-the-kit', 'depth', 'write-a-handler', 'write-rules', 'demo-data', 'uniwind-and-base', 'motion', 'skia-and-effects'],
  listed: ['touch-and-motion', 'smooth-lists'],
};
