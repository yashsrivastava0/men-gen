/** Tool groups and folders the role files share (design 5.2, 4.10). */
import type { TaskRecord, ToolName } from '../contracts/index.ts';

export const READ: ToolName[] = ['read', 'grep', 'glob'];
export const WRITE: ToolName[] = ['edit', 'write'];
export const SEE: ToolName[] = ['try', 'look'];
export const DEEP: ToolName[] = ['bash', 'tap', 'logs'];
export const END: ToolName[] = ['done', 'cannot'];

export type LeaseInput = Pick<TaskRecord, 'screen' | 'screens' | 'area' | 'brief'>;

/** The screens a task is about: `screen`, else `screens`. Sorted, once each. */
export function screensOf(task: LeaseInput): string[] {
  const ids = task.screen ? [task.screen] : task.screens;
  return [...new Set(ids)].sort();
}

export function screenFolders(task: LeaseInput): string[] {
  return screensOf(task).map((id) => `frontend/screens/${id}/`);
}

/** Paths a task names itself (`brief.paths`): how a fixer gets its lease. */
export function namedPaths(task: LeaseInput): string[] {
  const paths = task.brief['paths'];
  return Array.isArray(paths) ? [...new Set(paths.filter((p): p is string => typeof p === 'string'))].sort() : [];
}
