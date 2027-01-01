/** Names every part of the harness shares. No logic. Source: docs/harness-study/design/00-decisions.md, sections 1 and 12. */

export const ROLES = [
  'art-director', 'rules', 'calls', 'data', 'kit', 'example', 'screen', 'test-writer',
  'reviewer', 'shared-fixer', 'fixer', 'editor', 'backend',
] as const;
export type RoleName = (typeof ROLES)[number];

/** A job is a row of config/settings.yaml: one per role, plus two that are not workers of their own. */
export const JOBS = [...ROLES, 'fixer-try3', 'test-compare'] as const;
export type JobName = (typeof JOBS)[number];

export const TOOLS = [
  'read', 'grep', 'glob', 'edit', 'write', 'check', 'try', 'look', 'request', 'find_image',
  'model_op', 'done', 'cannot', 'bash', 'tap', 'logs', 'ask_user', 'report',
] as const;
export type ToolName = (typeof TOOLS)[number];
/** A tool of a plug-in: `<plug-in>__<tool>`. None of our own has two underscores in a row. */
export type PluginToolName = `${string}__${string}`;

export const TASK_STATUSES = [
  'pending', 'running', 'waiting', 'publishing', 'done', 'placeholder', 'failed', 'blocked', 'needs_user', 'cancelled',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const FINAL_STATUSES: readonly TaskStatus[] = ['done', 'placeholder', 'failed', 'cancelled'];

/** What a task is for. The role says who does it. */
export const TASK_KINDS = [
  'art-direction', 'rules', 'calls', 'data', 'kit', 'example', 'tests', 'screen', 'journey-tests',
  'review', 'shared-fix', 'fix', 'change', 'backend',
] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

/** Phases of a build (design 1.3). `preview1` and `preview2` wait for the user. */
export const PHASES = ['0', '1', '2a', '2b', '3', '4', '5', 'preview1', '6', '7', 'preview2'] as const;
export type Phase = (typeof PHASES)[number];

export type PublicationState = 'committed' | 'activated' | 'verified' | 'recorded' | 'rolled_back';

/** Every judging answer is one of three. `did-not-run` is never a pass. */
export type Verdict = 'pass' | 'fail' | 'did-not-run';

/** One row of the checklist (design 7.11). */
export type CoverageState = 'passed' | 'failed' | 'blocked' | 'waiting' | 'not-run' | 'stale' | 'unsteady';

export type SharedArea = 'look' | 'behaviour';

export type IdPrefix = 'bld' | 'tsk' | 'cnv' | 'chg' | 'flt' | 'req' | 'fnd' | 'ast' | 'pub';
