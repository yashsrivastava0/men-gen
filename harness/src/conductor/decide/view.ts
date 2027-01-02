/** Everything `decide` may look at. Built by the loop from saved state plus the few facts that live only in memory. */
import type {
  AppModel, BuildRecord, ChangeRecord, FaultRecord, Finding, JobName, Phase, QuestionRecord, RequestRecord, RoleName,
  Settings, SharedNote, TaskKind, TaskRecord, VerificationRecord,
} from '../../contracts/index.ts';

/** Work done by code, not by a model. `key` is stable, so the same job is never started twice. */
export interface JobSpec { key: string; kind: 'intake' | 'skeleton' | 'verify' | 'preview' | 'requests' | 'changes' | 'backend-plan' | 'backend-ready' | 'backend-join'; screens?: string[]; journeys?: string[]; whole?: boolean }
export interface JobResult { ok: boolean; ran: boolean; say: string }

export interface NewTask {
  key: string;
  kind: TaskKind;
  role: RoleName;
  phase: Phase;
  title: string;
  screen?: string | null;
  screens?: string[];
  group?: string | null;
  area?: string | null;
  place?: number;
  after?: string[]; // keys of the tasks it waits for
  change?: string | null;
  retry_of?: string | null;
  brief?: Record<string, unknown>;
}

export interface Ask { id: string; text: string; options: string[]; task?: string | null }

export interface Flight { task: string; attempt: number; role: RoleName; job: JobName; seat: boolean; wantsSeat: boolean }
export interface Front { first: number; last: number; warmed: boolean }

export interface RunFacts {
  flights: Flight[];
  jobs: string[]; // keys of code jobs at work
  jobFailures: Record<string, { times: number; ran: boolean; say: string }>;
  submitted: string[]; // tasks handed to the gate by the conductor itself
  gateQueue: number;
  gateIdle: boolean;
  trialQueue: number;
  fronts: Partial<Record<JobName, Front>>;
  noRoom: JobName[];
  outage: { since: number; until: number } | null;
  diskFreeGb: number;
  head: string | null; // last recorded commit
  spentBuild: number;
  spentPhase: number;
  firstCost: Partial<Record<JobName, number>>;
  warned: boolean;
  lastRun: Record<string, number>; // job key -> when it last ended
  returnedFiles: string[]; // shared files that came back to an earlier content
}

export interface View {
  build: BuildRecord;
  settings: Settings;
  model: AppModel | null;
  tasks: TaskRecord[];
  requests: RequestRecord[];
  questions: QuestionRecord[];
  faults: FaultRecord[];
  findings: Finding[];
  changes: ChangeRecord[];
  revisions: SharedNote[];
  verifications: VerificationRecord[];
  run: RunFacts;
}

export type Action =
  | { do: 'create'; task: NewTask }
  | { do: 'start'; task: string; job: JobName }
  | { do: 'resume'; task: string }
  | { do: 'submit'; task: string }
  | { do: 'placeholder'; task: string; say: string }
  | { do: 'halt'; task: string } // blocked while its worker still talks: every tool refuses it, and each turn costs
  | { do: 'stop-first'; tasks: string[] } // they hold what a settling task needs: stopped, copies kept
  | { do: 'end'; task: string; status: 'failed' | 'blocked' | 'cancelled'; say: string }
  | { do: 'unblock'; task: string }
  | { do: 'judge-again'; task: string } // its checks did not run: once more over its files, by itself
  | { do: 'judged'; task: string } // the judge of its tests has answered
  | { do: 'again'; task: string; because: string } // a placeholder whose neighbour stands now
  | { do: 'tidy'; task: string } // final, but its copy is still there: a crash or the gate's own recovery ended it
  | { do: 'join-faults'; task: string; faults: string[] }
  | { do: 'close-faults'; faults: string[]; status: 'unfixed' | 'dropped' }
  | { do: 'job'; job: JobSpec }
  | { do: 'ask'; ask: Ask }
  | { do: 'phase'; to: Phase }
  | { do: 'finish' }
  | { do: 'warn-budget' }
  | { do: 'pause'; because: string }
  | { do: 'gate' };

export const FINAL = new Set(['done', 'placeholder', 'failed', 'cancelled']);
export const isOpen = (t: TaskRecord): boolean => ['running', 'waiting', 'publishing'].includes(t.status);
/**
 * Work the app can do without: when its tries are used up, nobody waits for it and nobody is asked. What is missing is
 * said first in every report (snapshot, `unproven`). A screen without written tests is still judged by every check made by code.
 */
export const goesWithout = (t: TaskRecord): boolean => t.status === 'failed' && t.change === null && ['tests', 'journey-tests', 'review'].includes(t.kind);
/** Tests whose judging did not run (a model without an answer, a machine fault): nobody is asked before one more go. A judge of a dispute has told its asker already. */
export const goesAgain = (t: TaskRecord): boolean => t.status === 'blocked' && t.brief.not_run === true && t.retry_of === null && t.change === null
  && ['tests', 'journey-tests'].includes(t.kind) && !['dependency', 'versions'].includes(String(t.brief.blocked_by)) && t.brief.requests === undefined;
export const keyOf = (t: TaskRecord): string => String(t.brief.key ?? t.id);

/** The newest task of a key: a "try again" makes `key~2`, which stands for `key`. */
export function byKey(v: View, key: string): TaskRecord | undefined {
  return v.tasks.findLast((t) => keyOf(t).split('~')[0] === key);
}
export const answerOf = (v: View, id: string): string | null => v.questions.find((q) => q.id === id)?.answer ?? null;
export const asked = (v: View, id: string): boolean => v.questions.some((q) => q.id === id);
