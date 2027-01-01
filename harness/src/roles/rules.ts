/** Writes the book's rules as plain functions, and the store facts of the model. */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, WRITE } from './groups.ts';

export const rules: RoleDefinition = {
  name: 'rules',
  tools: ['read', 'grep', ...WRITE, 'check', 'request', 'model_op', ...END],
  lease: () => ['shared/rules/'],
  noRead: () => [],
  mayReadInputs: false,
  copyHasTests: true, // the rule tests made from the book's worked examples run in `check`
  skills: ['write-rules'],
};
