import { describe, expect, it } from 'vitest';
import type { Parts } from '../../../src/conductor/parts.ts';
import { afterWorker } from '../../../src/conductor/worker.ts';
import type { TaskRecord } from '../../../src/contracts/index.ts';

describe('the answer of a worker (design 4.2, 4.12)', () => {
  it('keeps the words a worker gave for what it cannot do: that is what the user is asked about', async () => {
    const task = { id: 't', attempt: 1, status: 'running', outcome: { kind: 'cannot', say: 'The book names no time.' }, brief: { strong: true } } as unknown as TaskRecord;
    const patched: Partial<TaskRecord>[] = [];
    const p = {
      d: { state: { task: () => task, log: () => {}, questions: () => [], leases: { release: async () => {} } } },
      tasks: { patch: async (_: string, change: Partial<TaskRecord>) => { patched.push(change); return task; } },
      flights: { attemptOf: () => 1, stoppedBy: () => undefined, end: () => {} },
      memory: { outage: null },
    } as unknown as Parts;
    await afterWorker(p, 't', 1, { kind: 'cannot', why: 'cannot: accepted. The task ends here.' } as never);
    expect(patched[0]!.outcome?.say).toBe('The book names no time.');
  });

  it('leaves a task the gate blocked as it is: a conversation that goes on may not send it to the gate again', async () => {
    const task = { id: 't', attempt: 1, status: 'blocked', copy: '/nowhere', role: 'test-writer', files: [], model_ops: [], brief: {} } as unknown as TaskRecord;
    const done: string[] = [];
    const p = {
      d: { state: { task: () => task, log: () => {} } },
      tasks: { patch: async () => { done.push('patch'); return task; } },
      flights: { attemptOf: () => 1, stoppedBy: () => undefined, end: () => done.push('flight ended') },
      memory: { outage: null },
    } as unknown as Parts;
    for (const kind of ['capped', 'stalled', 'done', 'harness_fault'] as const) await afterWorker(p, 't', 1, { kind, why: '', lastResults: [] } as never);
    expect(done).toEqual(Array(4).fill('flight ended'));
  });
});
