/** Writes starting states and the necessary tests, from the book's lines. Never sees the code it tests. */
import type { RoleDefinition } from '../contracts/index.ts';
import { END, READ, WRITE, screensOf } from './groups.ts';
import type { LeaseInput } from './groups.ts';

const OWN_FOLDERS = new Set(['calls', 'rules', 'journeys']);

/** An area is `calls/<area>`, `rules`, `journeys` or `journeys/<group>`; a bare word is a call area. */
function lease(task: LeaseInput): string[] {
  if (task.area) {
    const first = task.area.split('/')[0]!;
    return [OWN_FOLDERS.has(first) ? `tests/${task.area}/` : `tests/calls/${task.area}/`];
  }
  return screensOf(task).map((id) => `tests/${id}/`);
}

export const testWriter: RoleDefinition = {
  name: 'test-writer',
  tools: [...READ, ...WRITE, 'check', ...END],
  lease,
  noRead: () => ['frontend/screens/', 'shared/calls/'],
  mayReadInputs: false,
  copyHasTests: true,
  skills: ['write-tests', 'starting-states', 'depth', 'journeys', 'demo-data'],
};
