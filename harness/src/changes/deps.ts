/** What both services of this part are given, and the one way they make a full task record. */
import type {
  AppModel, AppModelStore, BuildPaths, CheckService, Clock, Gate, Generators, HarnessConfig, ModelOp, ModelPort, PluginHost, Processes, StateStore,
  TaskRecord, TrialService, Workspace,
} from '../contracts/index.ts';
import { newId } from '../core/index.ts';

export interface ChangesDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  clock: Clock;
  state: StateStore;
  workspace: Workspace;
  processes: Processes;
  models: AppModelStore;
  generators: Generators;
  modelPort: ModelPort;
  checks: CheckService;
  trials: TrialService;
  gate: Gate;
  /** the tools the owner's plug-ins give a role: the reader of a wish must know what the editor can look up */
  plugins?: Pick<PluginHost, 'toolsFor'>;
  /** `migrate` of the backend, once the app has its own database: writes the next migration into the change copy */
  migrate?: (model: AppModel, appDir: string, o: { ops: ModelOp[]; drops: string[]; yes: string[] }) => Promise<{ status: 'written' | 'nothing' | 'needs-yes' | 'refused'; asks: string[]; refused: string[] }>;
}

export function fullTask(deps: ChangesDeps, part: Partial<TaskRecord>): TaskRecord {
  const now = deps.clock.now().toISOString();
  const build = deps.state.build();
  return {
    id: newId('tsk'), build: build.id, kind: 'shared-fix', role: 'shared-fixer', phase: build.phase, title: '', screen: null,
    screens: [], group: null, area: null, status: 'pending', step: '', attempt: 1, priority: 0, place: 0, depends_on: [],
    lease: [], holds_lease: false, copy: null, files: [], model_ops: [], base_commit: null,
    seen_revision: build.shared_revision, waiting_on: null, conversations: [], tries: {}, done_failures: 0, restarts: 0,
    requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [], retry_of: null, change: null,
    brief: {}, outcome: null, created: now, updated: now, ...part,
  };
}

export const text = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value));
export const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(text) : []);
