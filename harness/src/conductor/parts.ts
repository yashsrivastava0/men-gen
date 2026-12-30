/** What the conductor's own files share: the ports, the records helper, the flights and the inbox. */
import type { AppModel, JobName } from '../contracts/index.ts';
import type { Front, JobResult } from './decide/view.ts';
import type { ConductorDeps } from './deps.ts';
import type { Flights } from './flights.ts';
import type { Inbox } from './inbox.ts';
import type { Tasks } from './tasks.ts';

export interface Memory {
  model: AppModel | null;
  modelAt: string | null; // the commit the model was read at
  jobs: Set<string>;
  jobFailures: Record<string, { times: number; ran: boolean; say: string }>;
  lastRun: Record<string, number>;
  submitted: Set<string>;
  fronts: Partial<Record<JobName, Front & { hash: string }>>;
  outage: { since: number; until: number } | null;
  warned: boolean;
  returnedFiles: string[];
  returnedAt: number;
  diskFreeGb: number;
  previewUrl: string | null;
  moved: string | null; // why this build may not simply go on (another builder or book), in words
}

export interface Parts {
  d: ConductorDeps;
  tasks: Tasks;
  flights: Flights;
  inbox: Inbox;
  memory: Memory;
}

export const newMemory = (): Memory => ({
  model: null, modelAt: null, jobs: new Set(), jobFailures: {}, lastRun: {}, submitted: new Set(), fronts: {}, outage: null, warned: false,
  returnedFiles: [], returnedAt: 0, diskFreeGb: Infinity, previewUrl: null, moved: null,
});

export const lastRecorded = (d: ConductorDeps): string | null => d.state.publications().findLast((p) => p.state === 'recorded')?.commit ?? null;
export const passedJob: JobResult = { ok: true, ran: true, say: '' };
