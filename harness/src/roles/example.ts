/** Builds the two or three screens that set the bar for the whole app. */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, SEE, WRITE, screenFolders } from './groups.ts';
import { DESIGN_SKILLS, SCREEN_SKILLS } from './screen.ts';

export const example: RoleDefinition = {
  name: 'example',
  tools: ['read', 'grep', ...WRITE, 'check', 'request', 'find_image', ...SEE, ...END],
  lease: screenFolders,
  noRead: () => ['tests/'],
  mayReadInputs: true,
  copyHasTests: false,
  skills: SCREEN_SKILLS,
  listed: DESIGN_SKILLS,
};
