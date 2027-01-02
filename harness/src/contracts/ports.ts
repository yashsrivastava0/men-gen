/**
 * The ports: how the parts of the harness call each other.
 * A module imports `contracts` and `core`, exports ONE factory named in each header below, and receives
 * every other part as an argument. Only `src/compose` knows them all. `pnpm layers` checks this.
 */
import type { AppModel, ModelOp, OpContext, OpResult } from './app-model.ts';
import type { JobName, Phase, PluginToolName, RoleName, SharedArea, TaskStatus, ToolName, Verdict } from './names.ts';
import type {
  BuildLogLine, BuildRecord, ChangeRecord, ChatMessage, DoneNotes, FaultRecord, Finding, HarnessEvent, HarnessEventType,
  LedgerLine, PublicationRecord, QuestionRecord, RecordedFile, RequestItem, RequestRecord, SharedNote, TaskRecord,
  VerificationRecord,
} from './records.ts';
import type { HarnessConfig, Level, ModelRecord, Settings } from './settings.ts';

// ---------------------------------------------------------------- basics (src/core)

export interface Clock { now(): Date; ms(): number; sleep(ms: number, signal?: AbortSignal): Promise<void> }

export interface BuildPaths {
  root: string; // builds/<app>
  live: string; inputs: string; work: string; staging: string; trial: string; data: string;
  state: string; logs: string; shots: string; preview: string; // preview: the build the preview serves
  libraries: string; // the template's node_modules, linked into every copy
  template: string; // harness/template
}

// ---------------------------------------------------------------- state (src/state): createState(paths, clock)

export interface StateStore {
  readonly paths: BuildPaths;
  lock(): Promise<{ release(): Promise<void> }>; // throws HarnessError('locked') when another process holds it
  build(): BuildRecord;
  hasBuild(): boolean;
  saveBuild(change: Partial<BuildRecord>): Promise<BuildRecord>;
  tasks(): TaskRecord[]; // creation order, from memory; disk is written before the promise of save resolves
  task(id: string): TaskRecord;
  saveTask(task: TaskRecord): Promise<void>; // temp file, flush, rename; emits task.changed
  requests(): RequestRecord[]; saveRequest(r: RequestRecord): Promise<void>;
  questions(): QuestionRecord[]; saveQuestion(q: QuestionRecord): Promise<void>;
  faults(): FaultRecord[]; saveFault(f: FaultRecord): Promise<void>;
  findings(): Finding[]; saveFinding(f: Finding): Promise<void>;
  changes(): ChangeRecord[]; saveChange(c: ChangeRecord): Promise<void>;
  chat(): ChatMessage[]; say(m: Omit<ChatMessage, 'id' | 'at'>): Promise<ChatMessage>;
  publications(): PublicationRecord[]; addPublication(p: PublicationRecord): Promise<void>;
  revisions(): SharedNote[]; addRevision(n: SharedNote): Promise<void>;
  verifications(): VerificationRecord[]; addVerifications(v: VerificationRecord[]): Promise<void>;
  ledger: { add(l: LedgerLine): Promise<void>; spent(by?: { task?: string; phase?: Phase; job?: JobName }): number };
  log(line: Omit<BuildLogLine, 'ts' | 'seq' | 'build' | 'phase'>): void;
  transcript(conversation: string): { append(row: unknown): Promise<void>; read(): Promise<unknown[]> };
  emit(type: HarnessEventType, data: Record<string, unknown>, at?: { task?: string; screen?: string }): void;
  events(fromSeq?: number): HarnessEvent[];
  subscribe(fn: (e: HarnessEvent) => void): () => void;
  leases: LeaseBook;
  flush(): Promise<void>;
}

export interface LeaseBook {
  overlaps(a: string[], b: string[]): boolean;
  isFree(paths: string[], exceptTask?: string): boolean;
  grant(task: string, paths: string[]): Promise<boolean>; // all or none
  release(task: string): Promise<void>;
  holderOf(path: string): string | null;
  covers(lease: string[], path: string): boolean;
  rebuild(tasks: TaskRecord[]): Promise<void>;
}

// ---------------------------------------------------------------- copies and git (src/workspace): createWorkspace(paths, state)

export interface Workspace {
  initLive(): Promise<void>; // git init with our settings, first empty commit
  head(dir: string): Promise<string>;
  commitAll(dir: string, message: string, trailers: Record<string, string>): Promise<string>;
  /** a shallow clone of live (or of `from`), libraries linked, `.out/` ignored; screen roles get no tests/ */
  makeCopy(task: TaskRecord, from?: string): Promise<string>;
  /** writes every path outside the lease as `from` (default live) has it; returns the new base commit */
  syncCopy(task: TaskRecord, from?: string): Promise<string>;
  removeCopy(task: TaskRecord): Promise<void>;
  resetStaging(commit: string): Promise<void>; // staging = live at that commit, libraries linked
  applyFiles(fromDir: string, toDir: string, files: RecordedFile[]): Promise<void>;
  moveLive(fromDir: string, commit: string): Promise<void>; // live's head becomes that commit
  restoreLive(commit: string): Promise<void>;
  revertLiveTo(commit: string, message: string): Promise<string>; // a new commit with the old content
  changedPaths(dir: string, from: string, to: string): Promise<{ path: string; action: 'write' | 'delete' }[]>;
  showFile(dir: string, commit: string, path: string): Promise<string | null>;
  tag(dir: string, name: string, commit: string): Promise<void>;
  linkLibraries(dir: string): Promise<void>;
  cleanLeftovers(openTasks: TaskRecord[]): Promise<void>;
  freeDiskGb(): Promise<number>;
}

/** Child processes under one roof (src/workspace/processes.ts): createProcesses(paths) */
export interface Processes {
  run(cmd: string[], o: RunOptions): Promise<RunResult>; // kills the whole process group at the limit
  start(name: string, cmd: string[], o: RunOptions): Promise<RunningProcess>;
  killAll(): Promise<void>;
  killLeftovers(): Promise<void>;
}
export interface RunOptions {
  cwd: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  env?: Record<string, string>; // added to a short clean list; the harness's own environment is never passed on
  sandbox?: 'model-code' | 'browser' | 'none'; // model-code: no write outside cwd and the extra folders, no outside network; browser: nothing of the build is there
  writable?: string[];
  reads?: string[]; // folders beside cwd a boxed command needs; on Linux nothing else of the build is there
  readOnly?: boolean; // on Linux: a boxed command that does not write cwd itself
  reach?: number[]; // loopback ports of this machine a boxed command may call; it can call no other
  serves?: number; // the loopback port a boxed command listens on, which the harness then reaches
  stdin?: string;
  lowPriority?: boolean;
}
export interface RunResult { code: number | null; stdout: string; stderr: string; timedOut: boolean; ms: number }
export interface RunningProcess { pid: number; name: string; onLine(fn: (line: string) => void): void; output(): string; stop(): Promise<void>; exited: Promise<number | null> }

// ---------------------------------------------------------------- book and model

/** src/intake: runIntake(input) */
export interface IntakeInput { bookDir: string; inputsDir?: string; paths: BuildPaths; config: HarnessConfig; answers: { country: string | null; currency: string | null }; allowUnverifiedHash?: boolean; probe?: () => Promise<IntakeItem[]> }
export interface IntakeItem { id: string; level: 'block' | 'warn' | 'info'; verdict: Verdict; count?: number; say: string; do?: string; places?: string[] }
export interface IntakeReport { result: 'ready' | 'blocked'; blockers: IntakeItem[]; questions: { id: string; say: string; options: string[] }[]; warnings: IntakeItem[]; info: IntakeItem[]; not_built: string[]; guessed: string[]; estimate: { cost_micro_usd: number; minutes: number; note: string } }
export interface IntakeResult { report: IntakeReport; model: AppModel | null; bookHash: string }

/** src/app-model: loadModel, saveModel, applyOps, checkModel, usesOf, impactOf, planGroups, pickExamples, pickHardScreen */
export interface AppModelStore {
  load(appDir: string): Promise<AppModel>;
  save(appDir: string, model: AppModel): Promise<string[]>; // written paths, canonical form
  apply(model: AppModel, ops: ModelOp[], ctx: OpContext): OpResult;
  check(model: AppModel): { id: string; at: string; why: string }[]; // empty: every reference resolves
  uses(model: AppModel): UsesIndex;
  impact(before: AppModel, after: AppModel): ImpactReport;
  /** the operations this actor may use to add and correct, one line each, for a prompt */
  help?(actor: OpContext['actor']): string;
}
export type UsesIndex = Record<string, { screens: string[]; calls: string[]; rules: string[]; words: string[]; messages: string[]; tests: string[]; files: string[] }>;
export interface ImpactReport { screens: { id: string; why: string[] }[]; added: string[]; removed: string[]; calls: string[]; tests: string[]; shape_changed: boolean; look_changed: boolean; big: boolean }

/** src/generators: createGenerators() */
export interface Generators {
  /** writes every regenerated file and deletes the ones the old manifest had and the new one has not */
  generate(model: AppModel, appDir: string): Promise<GeneratedManifest>;
  /** writes a seed only where the file is absent: call stubs, kit stubs, screen placeholders */
  seed(model: AppModel, appDir: string): Promise<string[]>;
  /** writes the libraries of the settings into a new app, or one that moves to a newer template; what is wrong when one is not installed, else null */
  addLibraries?(appDir: string, libraries: Settings['libraries']): Promise<string | null>;
  /** a screen with every part drawn and nothing working; only to test the tests */
  shell(model: AppModel, screen: string): string;
  placeholder(model: AppModel, screen: string, say: string): string;
  isGenerated(path: string): boolean; // by fixed place, no manifest needed
  /** stub left in a call, kit part or rules file? */
  isStub(source: string): boolean;
  verify(model: AppModel, appDir: string): Promise<{ same: boolean; different: string[] }>;
}
export interface GeneratedManifest { files: Record<string, string> } // path -> sha256; kept at shared/generated/manifest.json

// ---------------------------------------------------------------- models (src/models): createModelPort(config, state, clock)

export type VendorProblem = 'try_again' | 'ramp' | 'key' | 'billing' | 'budget' | 'too_long' | 'refused' | 'bad_request' | 'aborted' | 'offline';

export interface ResolvedModel { record: ModelRecord; level: Level; output: number; softCap: number | null; pictures: 'required' | 'allowed' | 'no'; job: JobName; isBackup: boolean }

export interface CallIdentity { build: string; phase: Phase; job: JobName; role: RoleName | null; task: string | null; conversation: string; group: string | null; priority: number }

export interface ModelPort {
  resolve(job: JobName, o?: { backup?: boolean }): ResolvedModel;
  /** Pi's StreamFn for one conversation: waits for the limiter, sets cache marks, retries nothing, writes the ledger */
  streamFor(model: ResolvedModel, who: CallIdentity): PiStream;
  sort(message: { stopReason?: string; errorMessage?: string } | Error): VendorProblem;
  waitBeforeRetry(problem: VendorProblem, attempt: number, message?: string): number | null; // ms, null: do not retry
  /** the trouble belongs to this one model (busy, refusing, its own allowance used up), so another model of the same vendor may still answer */
  otherModelHelps?(problem: VendorProblem, message: string): boolean;
  /** one or two sentences for a person: what the vendor's answer means and what to do; null: no better words than the error */
  plainWords?(problem: VendorProblem, message: string): string | null;
  /** one question, one answer, no tools (comparing tests with the book, a sentence for the user) */
  ask(job: JobName, who: Omit<CallIdentity, 'job'>, prompt: { system: string; user: string; pictures?: Picture[] }): Promise<{ text: string; cost_micro_usd: number }>;
  probe(jobs: JobName[]): Promise<IntakeItem[]>; // R1 to R6
  room(job: JobName): boolean; // does the limiter admit one more?
  warmed(job: JobName, key: string): boolean;
  /** `--max-usd`: what the build will have cost when this command stops; null: only the build's own limit counts */
  stopsAt?(): number | null;
}
export interface PiStream { model: unknown; streamFn: unknown; sessionId: string; thinkingLevel: string } // handed to Pi's Agent as is
export interface Picture { mime: 'image/png' | 'image/jpeg'; base64: string }

// ---------------------------------------------------------------- context and roles

/** src/roles: roleOf(name) */
export interface RoleDefinition {
  name: RoleName;
  tools: ToolName[];
  lease(task: Pick<TaskRecord, 'screen' | 'screens' | 'area' | 'brief'>): string[];
  /** paths this role may never read, on top of the common list */
  noRead(task: TaskRecord): string[];
  mayReadInputs: boolean;
  copyHasTests: boolean;
  skills: string[];
  /** skills the role text only names, each with its line: a worker opens one with `read skill:<name>` when its task needs it */
  listed?: string[];
}

/** src/context: createContext(deps) */
export interface ContextBuilder {
  /** builds and freezes the blocks; the same input gives the same bytes */
  build(task: TaskRecord, o: { appDir: string; model: AppModel; notes: SharedNote[]; handover?: string; faults?: FaultRecord[]; findings?: Finding[] }): Promise<WorkerContext>;
  /** faults that joined a task after its conversation began, as a message for that worker */
  faultNote(task: TaskRecord, faults: FaultRecord[], o: { appDir: string }): Promise<string>;
  sheet(model: AppModel, screen: string, reader: 'screen' | 'test-writer' | 'reviewer'): string;
  noteText(note: SharedNote): string;
  handover(task: TaskRecord, o: { appDir: string; lastResults: string[] }): Promise<string>;
  /** whether a worker of this kind feels a shared change; without it every worker is told */
  concerns?(note: SharedNote, role: RoleName): boolean;
}
export interface WorkerContext {
  system: string[]; // [app text, role text]: a cache mark after each
  group: string | null; // first message, shared by the group
  task: string; // second message
  hash: string; // of system + group
  tokens: number; // estimate
  pictures: Picture[]; // go with the group message, so they stay cached: the same for the whole group
  taskPictures?: Picture[]; // go with the task message: this task's own (a failing screen), which would rewrite the group's cache
}

// ---------------------------------------------------------------- tools (src/tools): createTools(deps) -> toolsFor(role, task)

export type ToolErrorCode =
  | 'outside_lease' | 'read_only' | 'stale_file' | 'no_match' | 'many_matches' | 'not_found' | 'bad_args' | 'too_large'
  | 'binary' | 'secret_path' | 'timeout' | 'busy' | 'not_run' | 'harness' | 'refused';

export interface ToolResult {
  text: string; // what the model reads
  pictures?: Picture[];
  error?: ToolErrorCode;
  /** set by done (after the gate's pass) and cannot (when accepted) */
  ends?: 'done' | 'cannot';
  details?: Record<string, unknown>; // for logs
}

export interface ToolDefinition {
  name: ToolName | PluginToolName;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema object, simple
  mode: 'parallel' | 'sequential';
  timeoutMs: number | null; // null: waits on a person or the gate
  run(input: Record<string, unknown>, call: { signal: AbortSignal; task: TaskRecord }): Promise<ToolResult>;
}

export interface ToolBox { toolsFor(role: RoleDefinition, task: TaskRecord): ToolDefinition[] }

// ---------------------------------------------------------------- plug-ins (src/plugins): createPlugins(deps)

export interface PluginHost {
  /** starts the servers and reads their tool lists, once; never fails: what is missing is told and left out */
  start(): Promise<void>;
  /** the same list, in the same order, every time after `start` */
  toolsFor(role: RoleName): ToolDefinition[];
  close(): Promise<void>;
}

// ---------------------------------------------------------------- the runner (src/runner): createRunner(deps)

export interface WorkerSpec {
  task: TaskRecord;
  job: JobName; // 'fixer-try3' for try 3
  backup: boolean;
  conversation: string; // cnv_…
  context: WorkerContext;
  tools: ToolDefinition[];
  limits: { turns: number; cost_micro_usd: number; minutes: number };
  /** called between turns, after every tool result: brings the copy up to date and returns what to tell */
  notes(): Promise<string[]>;
  /** saves the running numbers */
  onUse(used: TaskRecord['used']): Promise<void>;
}
export interface WorkerHandle { conversation: string; result: Promise<WorkerResult>; pause(): void; stop(): Promise<void> }
export interface WorkerResult {
  kind: 'done' | 'cannot' | 'tries_used' | 'stalled' | 'capped' | 'handover' | 'provider' | 'cancelled' | 'paused' | 'harness_fault' | 'refused';
  why: string;
  problem?: VendorProblem;
  used: TaskRecord['used'];
  lastResults: string[]; // short texts for a handover
  looked?: string[]; // one line for each read and search, for a handover
}
export interface Runner { run(spec: WorkerSpec): WorkerHandle }

// ---------------------------------------------------------------- checks (src/checks): createChecks(deps)

export interface CheckStep { name: 'lease' | 'parse' | 'house' | 'types' | 'lint' | 'book' | 'unit'; verdict: Verdict; problems: Problem[]; ms: number; why?: string }
export interface Problem { check: string; file: string | null; line: number | null; symbol: string | null; message: string; expected?: string; got?: string; screen?: string; book_lines?: string[] }
export interface CheckReport { verdict: Verdict; steps: CheckStep[]; text: string } // text: what the model reads (design 7.3)

export interface CheckService {
  /** the copy only; never edits a file */
  check(o: { appDir: string; task: TaskRecord; model: AppModel; paths?: string[]; signal?: AbortSignal }): Promise<CheckReport>;
  /** after write and edit: does it parse, do its imports exist? under 2 seconds */
  quick(appDir: string, path: string): Promise<Problem[]>;
  /** the whole app, for the gate: types and house rules of everything */
  whole(appDir: string, model: AppModel, signal?: AbortSignal): Promise<CheckReport>;
  faultsOf(problems: Problem[], screen: string | null): Omit<FaultRecord, 'id' | 'attempts' | 'first_seen' | 'last_seen' | 'status'>[];
  report(fault: FaultRecord, o: { task: TaskRecord | null; tries: number; triesMax: number; log: string[]; diff: string; earlier: string[]; shot?: string }): string; // logs/faults/<fault>.md
  /** the files, rules, words, tests … that a screen's result depends on (design 00, section 7 and A11) */
  fingerprint(appDir: string, model: AppModel, screen: string): Promise<string>;
  checklist(model: AppModel): { item: string; screen: string | null; kind: string; tags: string[]; needed: boolean; text: string }[];
  /** typed browser checks from structured fields, as one Playwright spec file */
  typedSpec(model: AppModel, screen: string): string;
  /** tests of the test writer: every test names its line, no only/skip/sleep, IDs exist */
  lintTests(appDir: string, model: AppModel, screen: string | null): Promise<Problem[]>;
}

// ---------------------------------------------------------------- running the app (src/trial): createTrials(deps)

export interface BuiltApp { dir: string; webDir: string; key: string } // key: hash of the sources, so an unchanged app is not built again
export interface RunningApp { url: string; port: number; stop(): Promise<void>; logs(): string[]; errors(): string[] }

export interface TrialService {
  buildWeb(appDir: string, o?: { signal?: AbortSignal; lowPriority?: boolean; mode?: 'test' | 'preview' }): Promise<{ ok: true; app: BuiltApp } | { ok: false; problems: Problem[] }>;
  serve(app: BuiltApp, o: { mode: 'test' | 'preview'; dataDir: string; port?: number; store?: 'memory' | 'pg'; logFile?: string }): Promise<RunningApp>;
  /** opens every route (or the named ones) and reads the console: the start test */
  startTest(running: RunningApp, model: AppModel, screens?: string[]): Promise<Problem[]>;
  /** runs spec files against a running app; testsDir is where tests/ comes from (live or the change copy) */
  runTests(running: RunningApp, o: { appDir: string; testsDir: string; screens?: string[]; journeys?: string[]; typed: boolean; model: AppModel; only?: string[]; reruns?: number; quick?: boolean; signal?: AbortSignal;
    /** the checks made by code that `try` has just passed on the very same content are not run again */ tried?: boolean }): Promise<TestRun>;
  /** tests without a browser: tests/rules, tests/calls, tests/generated/rules. A skipped test counts as waiting, never as a pass */
  runUnits(o: { appDir: string; testsDir: string; folders?: string[]; signal?: AbortSignal }): Promise<TestRun>;
  try(o: { task: TaskRecord; testsDir: string; model: AppModel; tests: 'all' | 'none'; only?: string[]; signal?: AbortSignal }): Promise<{ verdict: Verdict; run: TestRun | null; text: string }>;
  /** `element` only when LookInput named one and it was measured: null = it is not on the screen; absent = not measured */
  look(o: LookInput): Promise<{ ok: boolean; picture: Picture | null; text: string; shot: string | null; problems: Problem[]; element?: ElementShot | null }>;
  tap(o: { task: TaskRecord; model: AppModel; testsDir: string; action: 'press' | 'type' | 'swipe' | 'scroll' | 'back' | 'wait'; id?: string; text?: string; direction?: string; screen?: string; state?: string }): Promise<{ ok: boolean; text: string }>;
  logs(task: TaskRecord, o: { source: string; contains?: string; request_id?: string; lines?: number }): Promise<string>;
  closeTask(task: string): Promise<void>;
  closeAll(): Promise<void>;
  queueLength(): number;
}
export interface LookInput { task: TaskRecord; model: AppModel; testsDir: string; appDir?: string; screen: string; state?: string; device: 'web-small' | 'web-large' | 'phone'; dark?: boolean; large_text?: boolean; full_page?: boolean; words_only?: boolean; element?: string /* a test ID */; signal?: AbortSignal }
/** One element of a screen: its box in the window, in points, and a picture of only it. */
export interface ElementShot { x: number; y: number; width: number; height: number; picture: string /* base64 PNG */ }
export interface TestRun { verdict: Verdict; results: { id: string; title: string; screen: string | null; verdict: Verdict; unsteady: boolean; ms: number; message?: string; expected?: string; got?: string; book_lines: string[]; guards: ('money' | 'permission' | 'saved-data' | 'duplicate')[] }[]; console: string[] }

// ---------------------------------------------------------------- the gate (src/gate): createGate(deps)

export interface GateVerdict { verdict: Verdict; text: string; faults: string[] /* fault IDs, tries counted */; commit: string | null; conflict?: boolean }
export interface Gate {
  /** the task is already `publishing` and saved; resolves when it was judged and, on a pass, recorded */
  submit(task: string): Promise<GateVerdict>;
  /** called by the conductor: starts a batch when one is ready */
  tick(): void;
  idle(): boolean;
  queueLength(): number;
  /** finish or undo a publication the process died in; before anything else after a restart */
  recover(): Promise<void>;
  /** back to an older version: a new version with the old content */
  restore(version: string, data: 'keep' | 'that-day'): Promise<PublicationRecord>;
  /** the newer template's own files into the published app, after the builder was updated; `ok: false` says why nothing changed */
  moveTemplate(): Promise<{ ok: boolean; say: string; nothing?: boolean }>;
  startPreview(): Promise<{ url: string }>;
  stopPreview(): Promise<void>;
}

// ---------------------------------------------------------------- shared work (src/changes): createRequests(deps), createChanges(deps)

export interface RequestService {
  make(task: TaskRecord, items: RequestItem[], signal: AbortSignal): Promise<{ status: RequestRecord['status']; text: string; revision: number | null }>;
  /** the builder itself asks whether these tests of a task that has ended are right; the answer comes into the record */
  dispute(task: TaskRecord, items: RequestItem[]): Promise<RequestRecord>;
  /** the open requests of one area, for its fixer task */
  open(area: SharedArea): RequestRecord[];
  /** answers what code can answer; returns the fixer tasks the conductor should create */
  tick(): Promise<Partial<TaskRecord>[]>;
  settle(task: TaskRecord, verdict: 'done' | 'failed', notes: DoneNotes | null, revision: number | null): Promise<void>;
}
export interface ChangeService {
  /** `later`: said before the app could be tried; it waits and is made at the first preview (M8) */
  wish(text: string, at?: { screen?: string; element?: string; later?: boolean }): Promise<ChangeRecord>;
  /** is the wish about the look alone? The art director and the kit then cover all of it. */
  aboutLook?(text: string): boolean;
  tick(): Promise<Partial<TaskRecord>[]>; // starts the next change when none runs
  settle(task: TaskRecord): Promise<void>;
  cancel(id: string): Promise<void>;
  /** a change on hold is tried again from the start */
  retry(id: string): Promise<void>;
}

// ---------------------------------------------------------------- the conductor (src/conductor): createConductor(deps)

export type UserAction =
  | { do: 'pause' } | { do: 'resume' } | { do: 'stop' }
  | { do: 'approve'; what: 'examples' | 'preview1' | 'preview2' }
  | { do: 'build-backend' }
  | { do: 'answer'; question: string; text: string }
  | { do: 'wish'; text: string; screen?: string; element?: string }
  | { do: 'retry' | 'placeholder' | 'cancel'; task: string }
  | { do: 'restore'; version: string; data: 'keep' | 'that-day' }
  | { do: 'raise-budget'; build: number }
  | { do: 'move-over' }; // go on after the builder or the book changed; the operator's choice, from the command line

export interface Conductor {
  start(): Promise<void>; // recovers, then goes on; resolves when the build stops or waits for a person with nothing running
  act(a: UserAction): Promise<{ ok: boolean; say: string }>;
  snapshot(): BuildSnapshot;
  /** the build is paused, and all that still runs are checks made by code: they cost nothing and are made again after `resume` */
  onlyChecks(): boolean;
}

export interface BuildSnapshot {
  build: BuildRecord;
  tiles: { screen: string; title: string; group: string; state: 'waiting' | 'writing tests' | 'building' | 'checking' | 'publishing' | 'done' | 'placeholder' | 'needs you' | 'blocked'; shot: string | null }[];
  phases: { phase: Phase; name: string; state: 'done' | 'running' | 'waiting' }[];
  tasks: { id: string; title: string; role: RoleName; status: TaskStatus; step: string; cost_micro_usd: number; /** of one that stands still: what stopped it */ why?: string; /** it was tried again: the newer one counts */ again?: true }[];
  questions: QuestionRecord[];
  changes: ChangeRecord[];
  versions: { version: string; at: string; what: string }[];
  spent_micro_usd: number;
  budget_micro_usd: number;
  /** `--max-usd` stops the running command before the build's own limit */ run_stops_at_micro_usd?: number;
  preview: { url: string | null; version: string };
  honest: { not_run: number; placeholders: string[]; degraded: string[]; never_on_a_phone: boolean; stand_in: boolean; gaps: string[];
    /** screens, calls and journeys that no written test proves: said first, everywhere */ unproven: string[];
    /** screens that work but fail tests of their own, and journeys that fail, a sentence each */ failing?: string[] };
  last_seq: number;
}

// ---------------------------------------------------------------- pictures (src/tools/pictures.ts): createPictures(deps)

export interface PictureService { find(o: { query: string; use: string; orientation?: string; count: number; style: string; appDir: string; signal: AbortSignal }): Promise<{ ok: boolean; text: string; files: string[] }> }
