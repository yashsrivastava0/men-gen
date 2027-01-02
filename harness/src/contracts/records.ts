/** What the harness keeps on disk under builds/<app>/state and logs (design 4.2, 8, 00 section 12). Money is whole micro-dollars. */
import type { JobName, Phase, PublicationState, RoleName, SharedArea, TaskKind, TaskStatus, Verdict } from './names.ts';

export interface BuildRecord {
  id: string; // bld_…
  app: string; // slug, the folder name
  name: string;
  phase: Phase;
  status: 'running' | 'paused' | 'stopping' | 'stopped' | 'needs_user' | 'finished' | 'failed';
  paused_because: string | null;
  book_dir: string;
  book_hash: string;
  app_version: string; // v0 before the first preview, then v1, v2 …
  shared_revision: number;
  answers: { country: string | null; currency: string | null };
  approvals: { examples: string | null; preview1: string | null; preview2: string | null }; // time of the yes
  store: 'memory' | 'pg';
  versions: { harness: string; runtime: string; template: string; node: string };
  created: string;
  updated: string;
}

export interface TaskRecord {
  id: string; // tsk_…
  build: string;
  kind: TaskKind;
  role: RoleName;
  phase: Phase;
  title: string; // plain words, shown to people
  screen: string | null;
  screens: string[]; // for journeys, reviews, fixes across screens
  group: string | null;
  area: string | null; // call area, shared-fixer area, test area
  status: TaskStatus;
  step: string; // plain word: writing tests, building, checking, publishing …
  attempt: number;
  priority: number; // 0 first
  place: number; // order inside its group or phase
  depends_on: string[];
  lease: string[]; // folders end with '/'
  holds_lease: boolean;
  copy: string | null; // absolute folder
  files: RecordedFile[]; // what its own tools wrote or deleted; the only thing ever published
  model_ops: import('./app-model.ts').ModelOp[]; // applied again on the newest model by the gate
  base_commit: string | null;
  seen_revision: number;
  waiting_on: string | null; // request, question or publication ID
  conversations: string[];
  tries: Record<string, number>; // fault ID -> failed done
  done_failures: number;
  restarts: number;
  requests: number;
  disputes: number;
  used: { turns: number; active_ms: number; cost_micro_usd: number };
  degraded: string[];
  retry_of: string | null;
  change: string | null; // chg_… inside a user's change
  brief: Record<string, unknown>; // extra input for the role: fault report, wish, requests …
  outcome: TaskOutcome | null;
  created: string;
  updated: string;
}

export interface RecordedFile { path: string; action: 'write' | 'delete'; sha256: string | null }

export interface TaskOutcome {
  kind: 'done' | 'cannot' | 'placeholder' | 'failed' | 'cancelled';
  say: string; // one plain sentence
  notes: DoneNotes | null;
  commit: string | null;
}

/** The arguments of `done` (design 5.3). Handover notes are written from these by code. */
export interface DoneNotes {
  summary: string;
  decisions: string[];
  assumptions: string[];
  exceptions: { rule: string; request_id: string }[];
  states: { loading?: string; empty?: string; error?: string; offline?: string };
  questions: string[];
}

export interface FaultRecord {
  id: string; // flt_…
  key: string; // screen|check|file|symbol|code
  group: string; // file|symbol|code
  screen: string | null;
  check: string; // HR-04, TS2339, TC-05, T-113, build …
  file: string | null;
  symbol: string | null;
  code: string;
  message: string; // with how to fix it
  expected: string | null;
  got: string | null;
  book_lines: string[];
  sorted_as: 'app' | 'test' | 'state' | 'book' | 'shared' | 'unsorted';
  status: 'open' | 'fixed' | 'unfixed' | 'dropped';
  attempts: number;
  first_seen: string;
  last_seen: string;
}

/** How a screen's own tests went in the gate; `failed` with what each of them saw. */
export interface OwnTests {
  passed: number;
  total: number; // without those left out on purpose
  failed: { id: string; title: string; message: string; expected?: string; got?: string }[];
}

export interface RequestRecord {
  id: string; // req_…
  task: string;
  screen: string | null;
  area: SharedArea | 'code' | 'operator' | 'dispute';
  items: RequestItem[];
  status: 'open' | 'working' | 'answered' | 'refused' | 'timeout';
  answer: string | null;
  revision: number | null;
  made: string;
  answered: string | null;
}

export interface RequestItem {
  kind: 'component' | 'field' | 'call' | 'text' | 'rule_wrong' | 'test_wrong' | 'exception' | 'library';
  what: string;
  why: string;
  book_ref?: string;
  detail?: Record<string, unknown>;
}

export interface SharedNote {
  kind: 'shared_note' | 'user_wish';
  revision: number;
  change: string;
  commit: string;
  area: SharedArea | 'model' | 'app';
  files: string[];
  what: string;
  replaces: string;
  how: string;
  requests: string[]; // screens that asked
  at: string;
}

export interface QuestionRecord {
  id: string;
  task: string | null;
  text: string;
  options: string[]; // the recommended one first
  answer: string | null;
  asked: string;
  answered: string | null;
}

export interface PublicationRecord {
  id: string; // pub_…
  state: PublicationState;
  tasks: string[];
  commit: string;
  previous_commit: string;
  revision: number | null;
  app_version: string | null;
  at: string;
  why?: string;
}

export interface ChangeRecord {
  id: string; // chg_…
  wish: string;
  at_screen: string | null;
  at_element: string | null;
  status: 'queued' | 'planning' | 'asking' | 'building' | 'publishing' | 'done' | 'held' | 'cancelled';
  say: string; // what the user is told
  task: string | null;
  screens: string[];
  before_version: string;
  after_version: string | null;
  proven: 'test' | 'measured' | 'not proven';
  created: string;
  updated: string;
}

export interface Finding {
  id: string;
  screen: string;
  where: string | null;
  question: string;
  weight: 'blocks' | 'hurts' | 'taste';
  note: string;
  shot: string | null;
  status: 'open' | 'fixed' | 'kept';
}

/** One result of one check or test on one fingerprint. */
export interface VerificationRecord {
  item: string; // checklist ID: SCR-006.done, SCR-006.t4 …
  check: string;
  screen: string | null;
  verdict: Verdict;
  unsteady: boolean;
  fingerprint: string;
  commit: string;
  at: string;
  message?: string;
}

export interface LedgerLine {
  ts: string;
  build: string;
  phase: Phase;
  task: string | null;
  role: RoleName | null;
  job: JobName;
  conversation: string | null;
  model: string;
  vendor: string;
  level: string;
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
  reasoning: number;
  cost_micro_usd: number;
  ok: boolean;
}

/** logs/build.jsonl: one line per step of the harness. */
export interface BuildLogLine {
  ts: string;
  seq: number;
  build: string;
  phase: Phase;
  kind: 'model' | 'tool' | 'check' | 'trial' | 'publish' | 'gate' | 'decision' | 'user' | 'process' | 'error';
  result: 'ok' | 'pass' | 'fail' | 'did-not-run';
  [more: string]: unknown;
}

/** state/events.jsonl drives the web page. */
export type HarnessEventType =
  | 'build.changed' | 'phase.changed' | 'task.changed' | 'question.asked' | 'question.answered' | 'published'
  | 'rolled_back' | 'budget.warning' | 'fault.opened' | 'fault.closed' | 'finding.added' | 'chat.message'
  | 'change.changed' | 'shot.taken' | 'log';
export interface HarnessEvent { seq: number; ts: string; type: HarnessEventType; task?: string; screen?: string; data: Record<string, unknown> }

export interface ChatMessage { id: string; from: 'user' | 'harness'; text: string; at: string; change?: string; question?: string; options?: string[] }
