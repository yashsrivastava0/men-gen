/** Turns a user's wish into a change of the finished app. Never writes tests (design 5.2, 8.5). */
import type { RoleDefinition } from '../contracts/index.ts';
import { DEEP, END, READ, SEE, WRITE } from './groups.ts';

export const editor: RoleDefinition = {
  name: 'editor',
  tools: [...READ, ...WRITE, 'check', 'request', 'model_op', 'find_image', 'ask_user', ...SEE, ...DEEP, ...END],
  // `shared/` without generated/, model/ and changes/; `frontend/` without base/, which comes with the template
  lease: () => [
    'backend/', 'frontend/kit/', 'frontend/screens/', 'frontend/theme/',
    'shared/calls/', 'shared/demo/', 'shared/rules/', 'shared/upgrades/',
  ],
  noRead: () => [],
  mayReadInputs: true,
  copyHasTests: true, // its copy is the change copy: the test writer's work lands there too
  // pasted: what most wishes need; the rest a wish opens when it is about them (C5)
  skills: ['change-by-wish', 'build-a-screen', 'layout', 'depth', 'journeys', 'pictures', 'uniwind-and-base', 'large-text-and-dark'],
  listed: ['build-the-kit', 'art-direction', 'motion', 'write-a-handler', 'write-rules', 'demo-data', 'forms', 'lists', 'phone-abilities', 'skia-and-effects', 'repair-a-fault', 'backend-area', 'native-feel', 'touch-and-motion', 'smooth-lists', 'no-slop'],
};
