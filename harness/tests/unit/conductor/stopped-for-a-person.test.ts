/** B1: a worker that ended with a question holds no files, and what others published meanwhile is not undone. B10: a paused one goes on. */
import { describe, expect, it } from 'vitest';
import type { Parts } from '../../../src/conductor/parts.ts';
import { recover } from '../../../src/conductor/recovery.ts';
import { afterWorker, startWorker } from '../../../src/conductor/worker.ts';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { plainWords } from '../../../src/models/sort.ts';

const record = (o: Partial<TaskRecord>): TaskRecord => ({
  id: 't', build: 'b', kind: 'shared', role: 'calls', phase: '2b', status: 'running', step: 'building', attempt: 1, lease: ['shared/calls/tasks/'], holds_lease: true,
  copy: '/work/t', files: [], model_ops: [], base_commit: 'c1', seen_revision: 0, waiting_on: null, conversations: ['cnv_1'], tries: {}, done_failures: 0, restarts: 0,
  used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, screen: null, screens: [], brief: {}, outcome: null, change: null, ...o,
}) as TaskRecord;

/** Just enough of the conductor's parts for one worker's start and end. */
function fake(first: TaskRecord, workspace: Record<string, unknown> = {}) {
  let task = first;
  const released: string[] = [];
  const p = {
    d: {
      paths: { live: '/live' }, clock: { now: () => new Date(0) },
      config: { settings: { task: { turns_max: { calls: 9 }, cost_max: { calls: 9 }, minutes_max: 9 }, tries: { per_fault: 3, per_task: 6 } } },
      state: {
        task: () => task, tasks: () => [task], build: () => ({ status: 'running', shared_revision: 0 }), log: () => {}, questions: () => [], revisions: () => [], faults: () => [], findings: () => [], publications: () => [], changes: () => [],
        leases: { grant: async () => true, release: async (id: string) => void released.push(id), rebuild: async () => {} },
      },
      workspace, models: { load: async () => ({}) }, context: { build: async () => ({ system: [], hash: 'h' }) },
      modelPort: { resolve: () => ({ record: { vendor: 'v' } }) }, roleOf: () => ({}), toolbox: { toolsFor: () => [] },
      runner: { run: () => ({ result: new Promise(() => {}), pause: () => {}, stop: async () => {} }) },
      processes: { killLeftovers: async () => {} },
    },
    tasks: {
      now: () => '',
      patch: async (_: string, change: Partial<TaskRecord>, brief?: Record<string, unknown>) => (task = { ...task, ...change, ...(brief ? { brief: { ...task.brief, ...brief } } : {}) }),
    },
    flights: { add: () => {}, attach: () => {}, attemptOf: () => task.attempt, stoppedBy: () => null, end: () => {} },
    memory: { outage: null, fronts: {} }, inbox: { push: () => {} },
  } as unknown as Parts;
  return { p, task: () => task, released };
}
const settle = async (): Promise<void> => { for (let i = 0; i < 50; i += 1) await new Promise((r) => setImmediate(r)); };

describe('a task that stops with a question (B1)', () => {
  for (const kind of ['cannot', 'refused'] as const) {
    it(`gives its files back when the strong worker ended with ${kind}, and keeps its copy`, async () => {
      const f = fake(record({ brief: { strong: true } }));
      await afterWorker(f.p, 't', 1, { kind, why: 'no', used: record({}).used, lastResults: [] });
      expect(f.task()).toMatchObject({ status: 'needs_user', holds_lease: false, copy: '/work/t', brief: { let_go: true } });
      expect(f.released).toEqual(['t']);
    });
  }

  it('gives them back after a restart too: the worker that waited for the answer is gone', async () => {
    const f = fake(record({ status: 'needs_user', waiting_on: 'q1' }), { cleanLeftovers: async () => {} });
    (f.p.d.state as unknown as { build: () => unknown }).build = () => ({ status: 'paused', approvals: {} });
    (f.p.d.state as unknown as { saveBuild: () => Promise<void> }).saveBuild = async () => {};
    await recover(f.p, false);
    expect(f.task()).toMatchObject({ status: 'needs_user', holds_lease: false, brief: { let_go: true } });
  });

  it('leaves the holder of a running change alone: with it the change would lose its working copy', async () => {
    for (const [status, left] of [['building', 'waiting'], ['held', 'cancelled']] as const) {
      const f = fake(record({ status: 'waiting', change: 'chg_1', brief: { by_code: true, publish: true } }), { cleanLeftovers: async () => {} });
      Object.assign(f.p.d.state, { build: () => ({ status: 'paused', approvals: {} }), saveBuild: async () => {}, changes: () => [{ id: 'chg_1', task: 't', status }] });
      await recover(f.p, true);
      expect(f.task().status).toBe(left);
    }
  });

  it('a task left open by a change that is over is ended at the next start: it would keep its files from the next change', async () => {
    const f = fake(record({ status: 'pending', change: 'chg_1' }), { cleanLeftovers: async () => {} });
    Object.assign(f.p.d.state, { build: () => ({ status: 'paused', approvals: {} }), saveBuild: async () => {}, changes: () => [{ id: 'chg_1', task: 'other', status: 'held' }] });
    await recover(f.p, true);
    expect(f.task()).toMatchObject({ status: 'cancelled', holds_lease: false });
  });

  it('a worker that cannot start does not open a task again that was cancelled meanwhile', async () => {
    const f = fake(record({ status: 'pending', change: 'chg_1' }), { syncCopy: async () => { await f.p.tasks.patch('t', { status: 'cancelled', holds_lease: false }); throw new Error('no git folder of its own'); }, head: async () => 'c1' });
    await startWorker(f.p, 't', 'editor');
    await settle();
    expect(f.task()).toMatchObject({ status: 'cancelled', holds_lease: false, restarts: 0 });
  });

  const copies = (changed: string[]) => {
    const did: string[] = [];
    return { did, workspace: {
      head: async () => 'c2', changedPaths: async () => changed.map((path) => ({ path, action: 'write' as const })),
      removeCopy: async () => void did.push('removed'), makeCopy: async () => { did.push('made'); return '/work/t'; }, syncCopy: async () => { did.push('synced'); return 'c2'; },
    } };
  };
  const waited = () => record({ status: 'pending', holds_lease: false, brief: { let_go: true, answers_given: ['yes'] }, files: [{ path: 'shared/calls/tasks/add.ts', action: 'write', sha256: 'x' }] });

  it('starts again over the published files when others wrote the same ones while it waited: their work is not undone', async () => {
    const { did, workspace } = copies(['shared/calls/tasks/add.ts']);
    const f = fake(waited(), workspace);
    await startWorker(f.p, 't', 'calls');
    await settle();
    expect(did).toEqual(['removed', 'made', 'synced']);
    expect(f.task()).toMatchObject({ files: [], base_commit: 'c2', brief: { let_go: false, answers_given: ['yes'] } });
    expect(f.task().brief.handover).toContain('shared/calls/tasks/add.ts');
  });

  it('goes on in its own copy when nothing of its own was touched', async () => {
    const { did, workspace } = copies(['shared/calls/boxes/add.ts']);
    const f = fake(waited(), workspace);
    await startWorker(f.p, 't', 'calls');
    await settle();
    expect(did).toEqual(['synced']);
    expect(f.task().files).toHaveLength(1);
  });
});

describe('a shared change while a worker runs', () => {
  const told = async (change: string | null): Promise<string[]> => {
    const f = fake(record({ status: 'pending', role: 'kit', change }), { syncCopy: async () => 'c2' });
    (f.p.d.state as unknown as { revisions: () => unknown }).revisions = () => [{ revision: 1, for: 'kit' }, { revision: 2, for: 'screen' }];
    Object.assign(f.p.d.context, { concerns: (n: { for?: string }, role: string) => n.for === role, noteText: (n: { revision: number }) => `note ${n.revision}` });
    Object.assign(f.p.flights, { needSeat: async () => {} });
    let notes = async (): Promise<string[]> => ['never asked'];
    (f.p.d.runner as unknown as { run: (s: { notes: typeof notes }) => unknown }).run = (s) => { notes = s.notes; return { result: new Promise(() => {}), pause: () => {}, stop: async () => {} }; };
    await startWorker(f.p, 't', 'kit');
    await settle();
    await f.p.tasks.patch('t', { seen_revision: 0 });
    const out = await notes();
    expect(f.task()).toMatchObject({ seen_revision: 2, base_commit: 'c2' }); // its copy is up to date either way
    return out;
  };
  it('is told to those it concerns', async () => expect(await told(null)).toEqual(['note 1']));
  it('is not told inside a change of the user', async () => expect(await told('chg_1')).toEqual([]));
});

describe('a worker that was paused (B10)', () => {
  const saved = [{ message: { role: 'system', content: [{ type: 'text', text: 'You write calls.' }] } }, { message: { role: 'user', content: 'Write them.' } }];
  const started = async (end: Parameters<typeof afterWorker>[3]['kind'], problem?: 'budget' | 'billing') => {
    const f = fake(record({}), { syncCopy: async () => 'c1' });
    (f.p.d.state as unknown as { transcript: (c: string) => unknown }).transcript = (c: string) => ({ read: async () => (c === 'cnv_1' ? saved : []) });
    (f.p.d.modelPort as unknown as { resolve: () => unknown }).resolve = () => ({ record: { vendor: 'v' } });
    (f.p.d.state as unknown as { saveBuild: () => Promise<void> }).saveBuild = async () => {};
    (f.p.d.state as unknown as { emit: () => void }).emit = () => {};
    (f.p.flights as unknown as { pauseAll: () => void }).pauseAll = () => {};
    const conversations: string[] = [];
    (f.p.d.runner as unknown as { run: (s: { conversation: string }) => unknown }).run = (s) => {
      conversations.push(s.conversation);
      return { result: new Promise(() => {}), pause: () => {}, stop: async () => {} };
    };
    await afterWorker(f.p, 't', 1, { kind: end, why: 'x', ...(problem ? { problem } : {}), used: record({}).used, lastResults: [] });
    await startWorker(f.p, 't', 'calls');
    await settle();
    return conversations[0];
  };

  it('goes on in the conversation it was in, after a pause and after the money ran out', async () => {
    expect(await started('paused')).toBe('cnv_1');
    expect(await started('provider', 'budget')).toBe('cnv_1');
  });

  it('pauses with what the service means and what to do, in plain words', async () => {
    const f = fake(record({}));
    const saved: unknown[] = [];
    Object.assign(f.p.d.state, { saveBuild: async (b: unknown) => void saved.push(b), emit: () => {} });
    Object.assign(f.p.d.modelPort, { plainWords });
    (f.p.flights as unknown as { pauseAll: () => void }).pauseAll = () => {};
    await afterWorker(f.p, 't', 1, { kind: 'provider', why: 'meta API error (402): 402 status code (no body)', problem: 'billing', used: record({}).used, lastResults: [] });
    expect(saved).toEqual([{ status: 'paused', paused_because: expect.stringMatching(/no credit left.*then resume\. Nothing is lost\.$/) }]);
  });

  it('starts a new one where the service may answer with another model', async () => {
    expect(await started('provider', 'billing')).not.toBe('cnv_1');
  });
});
