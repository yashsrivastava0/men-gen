/** Repairs one named fault, inside the paths its task names. */
import type { RoleDefinition } from '../contracts/index.ts';
import { DEEP, END, READ, SEE, WRITE, namedPaths, screenFolders } from './groups.ts';

export const fixer: RoleDefinition = {
  name: 'fixer',
  tools: [...READ, ...WRITE, 'check', 'request', ...SEE, ...DEEP, ...END],
  lease: (task) => {
    const named = namedPaths(task);
    return named.length > 0 ? named : screenFolders(task);
  },
  noRead: () => ['tests/'], // it repairs the app from the fault report, never towards a test's text
  mayReadInputs: false,
  copyHasTests: false,
  skills: ['repair-a-fault', 'build-a-screen', 'journeys', 'write-a-handler', 'write-rules', 'forms', 'lists', 'motion', 'phone-abilities', 'large-text-and-dark', 'uniwind-and-base', 'skia-and-effects'],
  listed: ['native-feel', 'touch-and-motion', 'smooth-lists'],
};
