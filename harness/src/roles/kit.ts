/** Builds the app's own components, once, before the screens. */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, SEE, WRITE } from './groups.ts';

export const kit: RoleDefinition = {
  name: 'kit',
  tools: ['read', 'grep', ...WRITE, 'check', 'request', 'find_image', ...SEE, ...END],
  lease: () => ['frontend/kit/'],
  noRead: () => [],
  mayReadInputs: true,
  copyHasTests: true, // tests/generated/kit draws every state
  skills: ['build-the-kit', 'uniwind-and-base', 'layout', 'depth', 'pictures', 'motion', 'large-text-and-dark', 'forms'],
  listed: ['skia-and-effects', 'native-feel', 'touch-and-motion', 'smooth-lists', 'no-slop'],
};
