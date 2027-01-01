/** What every tool gets: the other parts of the harness, and the memory of one conversation. */
import type {
  AppModelStore, BuildPaths, CallIdentity, CheckService, Clock, Gate, Generators, HarnessConfig, JobName, ModelOpName, ModelPort,
  PictureService, Processes, RequestService, RoleDefinition, StateStore, TaskRecord, ToolDefinition, ToolName, ToolResult,
  TrialService, Workspace,
} from '../../contracts/index.ts';
import type { Seats } from '../../core/index.ts';
import type { WebNet } from './web.ts';

/** `web` of config/settings.yaml (the shape is checked in src/config/schema.ts). */
export interface WebSettings { enabled: boolean; domains: string[]; calls_max: number; max_bytes: number; timeout_s: number; search_uses: number; search_price: number }

/** A model with no tools of ours: it reads a page for the fixer, or searches with the vendor's own search (src/models). */
export interface WebModel {
  ask: ModelPort['ask'];
  search?(job: JobName, who: Omit<CallIdentity, 'job'>, prompt: { system: string; user: string }, o: { uses: number; domains: string[]; price_micro_usd: number }): Promise<{ text: string; searches: number }>;
}

export interface ToolDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  clock: Clock;
  state: StateStore;
  workspace: Workspace;
  processes: Processes;
  checks: CheckService;
  trials: TrialService;
  gate: Gate;
  requests: RequestService;
  models: AppModelStore;
  generators: Generators;
  pictures: PictureService;
  /** one line of help on the arguments of an operation, from src/app-model */
  opHelp?: (op: ModelOpName) => string;
  /** the skill store of src/skills; read opens `skill:<name>` through it */
  skills?: SkillStore;
  /** for web_fetch and web_search; without it they answer did-not-run */
  modelPort?: WebModel;
  /** the network web_fetch reads from; the real one when left out */
  web?: WebNet;
}
export interface SkillStore { load(name: string): Promise<{ name: string; text: string }> }

/** Lives as long as one conversation. `taskId` and `attempt` are fixed; everything else about the task is read from state. */
export interface Session {
  deps: ToolDeps;
  role: RoleDefinition;
  taskId: string;
  attempt: number;
  copy: string;
  seats: Seats; // checks.max: every check and every shell command takes one
  versions: Map<string, string>; // path -> sha256 when this conversation last read or wrote it
  editMisses: Map<string, number>;
  pictures: number;
  lastPicture: string | null;
  lastElements: string | null;
  lastShot: string | null;
  cannotRefused: boolean;
  reported: { question: string; screen: string }[];
  webCalls: number; // web.calls_max for each conversation
}

export interface Call { signal: AbortSignal; task: TaskRecord }
export type Args = Record<string, unknown>;
export interface ToolSpec {
  name: ToolName;
  description: string;
  parameters: Record<string, unknown>;
  mode: ToolDefinition['mode'];
  timeoutMs: number | null;
  /** repairs common mistakes before the arguments are checked */
  prepare?: (input: Args) => Args;
  /** file text is shown exactly; other results lose colours, ports and machine paths */
  exact?: boolean;
  run(input: Args, call: Call, s: Session): Promise<ToolResult>;
}
