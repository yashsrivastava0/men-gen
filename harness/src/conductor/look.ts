/** Builds the view `decide` reads, and refreshes the few facts that must be asked for. */
import type { JobName } from '../contracts/index.ts';
import { firstRequestCost } from './budget.ts';
import { jobFor } from './decide/retry.ts';
import type { View } from './decide/view.ts';
import { lastRecorded, type Parts } from './parts.ts';

/** The model after a publish, shared files that went back to an old content, and free disk. */
export async function refresh(p: Parts): Promise<void> {
  const { d, memory } = p;
  const head = lastRecorded(d);
  if (head && memory.modelAt !== head) {
    memory.model = await d.models.load(d.paths.live);
    memory.modelAt = head;
  }
  const revisions = d.state.revisions();
  if (revisions.length !== memory.returnedAt) {
    memory.returnedAt = revisions.length;
    memory.returnedFiles = await returned(p);
  }
  memory.diskFreeGb = await d.workspace.freeDiskGb();
}

async function returned(p: Parts): Promise<string[]> {
  const notes = p.d.state.revisions();
  const last = notes.at(-1);
  if (!last || notes.length < 3) return [];
  const back: string[] = [];
  for (const file of last.files) {
    const versions: (string | null)[] = [];
    for (const n of notes.filter((x) => x.files.includes(file))) versions.push(await p.d.workspace.showFile(p.d.paths.live, n.commit, file));
    const now = versions.at(-1);
    if (now && versions.slice(0, -2).includes(now) && versions.at(-2) !== now) back.push(file);
  }
  return back;
}

export function look(p: Parts): View {
  const { state, config, gate, trials, modelPort } = p.d;
  const m = p.memory;
  const s = config.settings;
  const tasks = state.tasks();
  const flights = p.flights.list();
  const jobs = [...new Set<JobName>([...tasks.filter((t) => t.status === 'pending').map((t) => jobFor(t, s)), ...flights.map((f) => f.job)])];
  const fronts: View['run']['fronts'] = {};
  for (const [job, f] of Object.entries(m.fronts) as [JobName, NonNullable<(typeof m.fronts)[JobName]>][]) {
    if (!f.warmed && f.hash) f.warmed = modelPort.warmed(job, f.hash);
    fronts[job] = { first: f.first, last: f.last, warmed: f.warmed };
  }
  const build = state.build();
  return {
    build, settings: s, model: m.model, tasks, requests: state.requests(), questions: state.questions(), faults: state.faults(), findings: state.findings(),
    changes: state.changes(), revisions: state.revisions(), verifications: state.verifications(),
    run: {
      flights, jobs: [...m.jobs], jobFailures: m.jobFailures, lastRun: m.lastRun, submitted: [...m.submitted], gateQueue: gate.queueLength(), gateIdle: gate.idle(),
      trialQueue: trials.queueLength(), fronts, noRoom: jobs.filter((j) => !modelPort.room(j)), outage: m.outage, diskFreeGb: m.diskFreeGb, head: lastRecorded(p.d),
      spentBuild: state.ledger.spent(), spentPhase: state.ledger.spent({ phase: build.phase }),
      firstCost: Object.fromEntries(jobs.map((j) => [j, firstRequestCost(modelPort, j)])), warned: m.warned, returnedFiles: m.returnedFiles,
    },
  };
}
