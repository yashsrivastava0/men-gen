/** What the conductor needs from the other parts. Ports only: `compose` hands them in. */
import type {
  AppModel, AppModelStore, BuildPaths, BuildRecord, ChangeService, CheckService, Clock, ContextBuilder, Gate, Generators, GroupRecord,
  HarnessConfig, IntakeInput, IntakeResult, ModelPort, Problem, Processes, RequestService, RoleDefinition, RoleName, Runner,
  StateStore, TaskRecord, ToolBox, TrialService, Workspace,
} from '../contracts/index.ts';

/** Phase 7 (src/backend). `plan` names one task for each area; `ready` looks before any worker starts; `join` switches the store. */
export interface BackendPart {
  plan(model: AppModel): Promise<Partial<TaskRecord>[]> | Partial<TaskRecord>[];
  ready(): Promise<{ ok: boolean; say: string }>;
  /** `problems`: what a proof that ran and failed found (check `join:…`). Without them a person is asked.
   *  `not_run`: the journeys nobody could try; they are recorded as not run, never as passed. */
  join(): Promise<{ ok: boolean; say: string; problems?: Problem[]; not_run?: { journey: string; why: string }[] }>;
}

export interface ConductorDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  clock: Clock;
  state: StateStore;
  workspace: Workspace;
  processes: Processes;
  models: AppModelStore;
  planGroups(model: AppModel): Record<string, GroupRecord>;
  pickExamples(model: AppModel): string[];
  pickHardScreen(model: AppModel): string | null;
  generators: Generators;
  intake(input: IntakeInput): Promise<IntakeResult>;
  modelPort: ModelPort;
  context: ContextBuilder;
  roleOf(name: RoleName): RoleDefinition;
  toolbox: ToolBox;
  runner: Runner;
  checks: CheckService;
  trials: TrialService;
  gate: Gate;
  requests: RequestService;
  changes: ChangeService;
  backend: BackendPart;
  /** the builder of today and the book as it is on disk; `bookHash` is '' when it cannot be read. Without it nothing is compared. */
  builtWith?(bookDir: string): Promise<{ versions: BuildRecord['versions']; bookHash: string }>;
  /** holds the computer awake until the returned function is called; the default is `core.holdSleep` */
  holdSleep?(): () => void;
}
