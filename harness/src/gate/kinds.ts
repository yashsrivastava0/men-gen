/** What a task touches: decides who goes alone and who may share a batch (design 4.12, forming a batch). */
import type { RecordedFile, TaskRecord } from '../contracts/index.ts';

const PICTURE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const NEVER = /^(app|runtime|spec|shared\/(generated|model|changes|upgrades))\//;

/** Pictures saved by code: allowed outside the lease and never a shared change. */
export function isPicture(file: RecordedFile): boolean {
  return file.action === 'write' && PICTURE.test(file.path) && !NEVER.test(file.path);
}

export function changesModel(task: TaskRecord): boolean {
  return task.model_ops.some((op) => op.op !== 'asset.add');
}

export function sharedFiles(task: TaskRecord): string[] {
  return task.files
    .filter((f) => !isPicture(f) && !f.path.startsWith('frontend/screens/') && !f.path.startsWith('tests/'))
    .map((f) => f.path);
}

export function isSharedChange(task: TaskRecord): boolean {
  return changesModel(task) || sharedFiles(task).length > 0;
}

export function goesAlone(task: TaskRecord): boolean {
  // a backend task is judged by the screens on both stores: each test loads its own data into the server, and only one
  // server opens a database folder, so it is never judged beside another, also when it wrote nothing
  return task.change !== null || task.role === 'editor' || task.role === 'backend' || isSharedChange(task);
}

/**
 * Does the batch write nothing but screen folders and their tests? Nothing outside them imports them, and each task's
 * own check already ran on the staged app, so a check of the whole app would find nothing new (S6).
 */
export function onlyScreens(tasks: TaskRecord[]): boolean {
  return tasks.every((t) => !goesAlone(t) && t.model_ops.length === 0
    && t.files.every((f) => isPicture(f) || /^(frontend\/screens|tests\/(SCR-[^/]+|journeys))\//.test(f.path)));
}

export function isPlaceholder(task: TaskRecord): boolean {
  return task.outcome?.kind === 'placeholder' || !!task.brief.placeholder;
}

const idsUnder = (task: TaskRecord, folder: string): string[] =>
  task.files.filter((f) => f.path.startsWith(folder)).map((f) => f.path.slice(folder.length).split('/')[0]!);

/** Screens whose code this task publishes. */
export function ownScreens(task: TaskRecord): string[] {
  const named = task.role === 'example' || task.role === 'screen' || task.role === 'fixer' ? [task.screen, ...task.screens] : [];
  return [...new Set([...named, ...idsUnder(task, 'frontend/screens/')])].filter((s): s is string => !!s);
}

/** Screens whose tests this task publishes. */
export function testedScreens(task: TaskRecord): string[] {
  const named = task.role === 'test-writer' ? [task.screen, ...task.screens] : [];
  const areas = new Set(['calls', 'rules', 'journeys', 'generated']);
  return [...new Set([...named, ...idsUnder(task, 'tests/')])].filter((s): s is string => !!s && !areas.has(s));
}

/** A screen and a change to its tests are never published together. */
export function testsClash(a: TaskRecord, b: TaskRecord): boolean {
  const meet = (tests: TaskRecord, code: TaskRecord) => testedScreens(tests).some((s) => ownScreens(code).includes(s));
  return meet(a, b) || meet(b, a);
}
