/** Builds one screen. Never sees a test or the content of a starting state (design 5.2). */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, READ, SEE, WRITE, screenFolders } from './groups.ts';

export const SCREEN_SKILLS = ['build-a-screen', 'layout', 'depth', 'journeys', 'pictures', 'motion', 'forms', 'lists', 'phone-abilities', 'large-text-and-dark', 'skia-and-effects', 'uniwind-and-base'];

/** Named in the role text, opened on demand: how an app looks and moves well. */
export const DESIGN_SKILLS = ['native-feel', 'touch-and-motion', 'smooth-lists', 'no-slop'];

export const screen: RoleDefinition = {
  name: 'screen',
  tools: [...READ, ...WRITE, 'check', 'request', 'find_image', ...SEE, ...END],
  lease: screenFolders,
  noRead: () => ['tests/'],
  mayReadInputs: true,
  copyHasTests: false,
  skills: SCREEN_SKILLS,
  listed: DESIGN_SKILLS,
};
