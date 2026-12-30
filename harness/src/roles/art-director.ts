/** Chooses this app's look, motion and picture style. Writes no file: only `model_op`. */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, READ } from './groups.ts';

export const artDirector: RoleDefinition = {
  name: 'art-director',
  tools: [...READ, 'check', 'model_op', 'request', 'find_image', ...END],
  lease: () => [],
  noRead: () => ['tests/'],
  mayReadInputs: true,
  copyHasTests: false,
  skills: ['art-direction', 'motion', 'pictures', 'large-text-and-dark'],
};
