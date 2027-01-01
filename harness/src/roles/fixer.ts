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
  // pasted: how to repair and what a screen is; a fault about one thing opens its skill (C5)
  skills: ['repair-a-fault', 'build-a-screen', 'journeys', 'uniwind-and-base'],
  listed: ['write-a-handler', 'write-rules', 'forms', 'lists', 'motion', 'phone-abilities', 'large-text-and-dark', 'skia-and-effects', 'native-feel', 'touch-and-motion', 'smooth-lists'],
};
