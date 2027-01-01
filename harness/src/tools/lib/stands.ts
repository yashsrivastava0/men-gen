/** A refused write or edit brings the file along: the worker goes on at once instead of spending a turn on read. */
import { sha256 } from '../../core/index.ts';
import type { Session } from './types.ts';

const ROOM = 12 * 1024;

export function asItStands(s: Session, path: string, bytes: Buffer, tool: 'edit' | 'write'): string {
  if (bytes.length > ROOM || bytes.subarray(0, 8000).includes(0)) return `Read it, then ${tool}.`;
  s.versions.set(path, sha256(bytes));
  return `This is how it stands now; take it into account and call ${tool} again:\n${bytes.toString('utf8').replace(/\r\n/g, '\n')}`;
}
