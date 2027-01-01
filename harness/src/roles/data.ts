/** Writes the demo data and its pictures. */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, WRITE } from './groups.ts';

export const data: RoleDefinition = {
  name: 'data',
  tools: ['read', 'grep', ...WRITE, 'check', 'find_image', ...END],
  lease: () => ['shared/demo/'],
  noRead: () => [],
  mayReadInputs: true,
  copyHasTests: true,
  skills: ['demo-data', 'pictures'],
};
