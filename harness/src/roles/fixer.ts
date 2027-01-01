/** Repairs one named fault, inside the paths its task names. */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, SEE, WRITE, namedPaths, screenFolders } from './groups.ts';

export const fixer: RoleDefinition = {
  name: 'fixer',
  tools: ['read', 'grep', ...WRITE, 'check', 'request', ...SEE, 'tap', 'logs', ...END],
  lease: (task) => {
    const named = namedPaths(task);
    return named.length > 0 ? named : screenFolders(task);
  },
  noRead: () => ['tests/'], // it repairs the app from the fault report, never towards a test's text
  mayReadInputs: false,
  copyHasTests: false,
  // pasted: how to repair; its files and its sheet come with the task, and a fault about one thing opens that skill
  skills: ['repair-a-fault'],
  listed: ['build-a-screen', 'write-a-handler', 'write-rules', 'journeys', 'forms', 'lists', 'motion', 'phone-abilities', 'large-text-and-dark', 'uniwind-and-base', 'skia-and-effects', 'native-feel', 'touch-and-motion', 'smooth-lists'],
};
