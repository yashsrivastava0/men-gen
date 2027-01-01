/** Builds one screen. Never sees a test or the content of a starting state (design 5.2). */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, SEE, WRITE, screenFolders } from './groups.ts';

/** Two finished screens, whole. What only some screens need (forms, lists, pictures, the phone) comes with the task (context/screen-task). */
export const SCREEN_SKILLS = ['build-a-screen'];

/** Named in the role text, opened on demand. */
export const DESIGN_SKILLS = ['layout', 'depth', 'journeys', 'pictures', 'motion', 'phone-abilities', 'skia-and-effects', 'native-feel', 'touch-and-motion', 'smooth-lists', 'no-slop'];

export const screen: RoleDefinition = {
  name: 'screen',
  tools: ['read', 'grep', ...WRITE, 'check', 'request', 'find_image', ...SEE, ...END],
  lease: screenFolders,
  noRead: () => ['tests/'],
  mayReadInputs: true,
  copyHasTests: false,
  skills: SCREEN_SKILLS,
  listed: DESIGN_SKILLS,
};
