/** "Try again" on work that a machine fault stopped goes on in the same copy; on anything else it starts new. */
import { describe, expect, it } from 'vitest';
import { Tasks } from '../../../src/conductor/tasks.ts';
import type { StateStore, TaskRecord } from '../../../src/contracts/index.ts';
import { FakeClock } from '../../../src/core/index.ts';

const FILES = ['frontend/screens/SCR-1/Screen.tsx', 'frontend/kit/X.tsx'].map((path) => ({ path, action: 'write' as const, sha256: 'x' }));
async function again(change: Partial<TaskRecord>): Promise<{ old: TaskRecord; fresh: TaskRecord }> {
  const list = new Map<string, TaskRecord>();
  const state = {
    task: (id: string) => list.get(id)!, tasks: () => [...list.values()], saveTask: async (t: TaskRecord) => void list.set(t.id, t), build: () => ({ id: 'bld_1', phase: '4' }),
  } as unknown as StateStore;
  const tasks = new Tasks(state, new FakeClock(), () => ({ lease: () => [] }) as never);
  const old = await tasks.fromPartial({
    kind: 'screen', role: 'screen', screen: 'SCR-1', status: 'blocked', lease: ['frontend/screens/SCR-1/'], copy: '/work/old', files: FILES, base_commit: 'c1',
    ...change, brief: { key: 'screen:SCR-1', not_run: true, handover: 'old words', ...change.brief },
  });
  const fresh = await tasks.again(old.id);
  return { old: list.get(old.id)!, fresh };
}

describe('try again', () => {
  it('keeps the copy and the files of work that was never judged wrong, and says so to the next worker', async () => {
    const { old, fresh } = await again({});
    expect(fresh).toMatchObject({ status: 'pending', copy: '/work/old', base_commit: 'c1', files: [FILES[0]], brief: { let_go: true, key: 'screen:SCR-1~2' } }); // the file outside its folders is left out
    expect(fresh.brief.handover).toContain('Do not write it again');
    expect(fresh.brief.not_run).toBeUndefined();
    expect([old.status, old.copy]).toEqual(['cancelled', null]); // so nobody tidies the folder away
  });
  it.each<[string, Partial<TaskRecord>]>([
    ['work that failed', { status: 'failed' }], ['work blocked for another reason', { brief: { not_run: false } }],
    ['a stand-in', { brief: { placeholder: true } }], ['part of a change, whose copy is the change itself', { change: 'chg_1' }], ['nothing written', { files: [] }],
  ])('starts new for %s', async (_name, change) => {
    const { fresh } = await again(change);
    expect([fresh.copy, fresh.files, fresh.brief.handover]).toEqual([null, [], undefined]);
  });
});
