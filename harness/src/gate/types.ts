/** What the parts of the gate share (design 4.12). */
import type {
  AppModel, AppModelStore, BuildPaths, BuiltApp, CheckService, Clock, Generators, HarnessConfig, ModelPort, OwnTests, Problem, Processes,
  RunningApp, SharedNote, StateStore, TaskRecord, TrialService, Verdict, Workspace,
} from '../contracts/index.ts';

export interface Health { ok: boolean; version?: string; shape?: number }

/** Moments where a crash is tested. In production `probe` is absent. */
export type CrashPoint = 'before-move' | 'live-moved' | 'committed' | 'activated' | 'verified' | 'rolled-back-written' | 'live-back';

export interface GateDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  clock: Clock;
  state: StateStore;
  workspace: Workspace;
  processes: Processes;
  models: AppModelStore;
  generators: Generators;
  checks: CheckService;
  trials: TrialService;
  /** contrast and other look rules of the app model; without it the art director's task is did-not-run */
  lookProblems?(model: AppModel, task?: TaskRecord): { id: string; at: string; why: string }[];
  /** the second model (modelPort.ask); without it a test task with money, permission or saved-data tests is did-not-run */
  ask?: ModelPort['ask'];
  onRecorded?(tasks: TaskRecord[], revision: number | null): void | Promise<void>;
  /** reads /_health of the running preview; a real request by default */
  health?(url: string): Promise<Health | null>;
  probe?(point: CrashPoint): void | Promise<void>;
}

/** Staging with the batch applied: one commit for each task on top of the recorded live. */
export interface Staged {
  tasks: TaskRecord[];
  base: string;
  commit: string;
  model: AppModel;
  revision: number | null;
  note: SharedNote | null;
}

export interface BuiltBatch { app: BuiltApp; running: RunningApp }

/** What a judge says about one task. `problems` already leaves out what plain live has too. */
export interface Judgement {
  verdict: Verdict;
  problems: Problem[];
  why: string;
  notes: string[]; // unsteady and waiting lines, shown, never blocking
  tests?: OwnTests; // a screen whose own tests were the only thing that failed, or that goes in with them open
  log?: string[]; // console lines when the app was run to judge it; they go into the fault reports
}

export const PASS: Judgement = { verdict: 'pass', problems: [], why: '', notes: [] };
export const failWith = (problems: Problem[]): Judgement => ({ verdict: 'fail', problems, why: '', notes: [] });
export const didNotRun = (why: string): Judgement => ({ verdict: 'did-not-run', problems: [], why, notes: [] });
export const problem = (check: string, message: string, more: Partial<Problem> = {}): Problem =>
  ({ check, file: null, line: null, symbol: null, message, ...more });
export const problemKey = (p: Problem): string => [p.screen ?? '', p.check, p.file ?? '', p.symbol ?? '', p.message].join('|');
