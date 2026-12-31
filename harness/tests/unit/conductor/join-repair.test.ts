/** A failed join proof is repaired like any fault: faults, a fix task, the join again, at most 3 times (requirements 12 and 13). */
import { describe, expect, it, vi } from 'vitest';
import type { Problem, TaskRecord } from '../../../src/contracts/index.ts';
import { faultsOf } from '../../../src/checks/faults.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { drive, live, newDisk, type Disk, type Script } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

const BROKEN: Problem = { check: 'join:calls_pg', file: null, line: null, symbol: 'adds a task', message: '1 of 4 failed, first "adds a task": expected 1 got 2', book_lines: [] };
const SAY = 'The app stays on the saved file. Failed: the same call tests on the database.';

const fixes = (disk: Disk): TaskRecord[] => disk.tasks.filter((t) => t.brief.join_fix === true);

/** A build with a join that fails `times` times, driven until it ends or asks about a failed job. */
async function build(times: number, o: { script?: Script; problems?: Problem[] } = {}) {
  const joins: number[] = [];
  hooks.change = (deps) => {
    const d = deps as ConductorDeps;
    d.checks.faultsOf = faultsOf;
    d.backend.join = async () => (joins.push(1), joins.length > times ? { ok: true, say: '' } : { ok: false, say: SAY, problems: o.problems ?? [BROKEN] });
  };
  const disk = newDisk();
  const l = live(disk, o.script);
  for (let turn = 0; turn < 30 && disk.build.status !== 'finished'; turn += 1) {
    await drive(l, l.conductor.start());
    const q = disk.questions.find((x) => x.answer === null);
    if (!q || q.id.startsWith('job:')) break;
    await drive(l, l.conductor.act({ do: 'answer', question: q.id, text: q.options[0]! }));
  }
  return { disk, joins, asked: disk.questions.find((q) => q.answer === null) };
}

describe('a failed join proof', () => {
  it('opens a fault, a backend fix task may touch screens too, and the join is run again', async () => {
    const r = await build(1);
    expect([r.disk.build.status, r.disk.build.store, r.joins.length, r.asked]).toEqual(['finished', 'pg', 2, undefined]);
    const [fix] = fixes(r.disk);
    expect(fixes(r.disk)).toHaveLength(1);
    expect(fix).toMatchObject({ kind: 'fix', role: 'backend', phase: '7', status: 'done' });
    const [fault] = r.disk.faults.filter((f) => f.check === 'join:calls_pg');
    expect(fault).toMatchObject({ status: 'fixed', screen: null, symbol: 'adds a task' });
    expect(fix!.brief.faults).toEqual([fault!.id]);
    expect(roleOf('backend').lease(fix!)).toEqual(['backend/', 'frontend/screens/', 'shared/calls/', 'shared/rules/']);
    expect(String(fix!.brief.join)).toContain('frontend/screens/');
  }, 120_000);

  it('is repaired at most 3 times, then the person is asked', async () => {
    const r = await build(99);
    expect([r.joins.length, fixes(r.disk).length]).toEqual([4, 3]);
    expect(r.asked).toMatchObject({ text: SAY, options: ['Try again', 'Stop'] });
    expect(r.disk.build.store).toBe('memory');
  }, 120_000);

  it('does not go round for ever when the fix task itself fails', async () => {
    const r = await build(99, { script: { gate: (key) => !key.startsWith('join-fix') } });
    expect([r.joins.length, fixes(r.disk).map((t) => t.status)]).toEqual([4, ['failed', 'failed', 'failed']]);
    expect(r.asked?.text).toBe(SAY);
  }, 120_000);

  it('that nobody could run is no fault and no try: the person is asked at once', async () => {
    const r = await build(99, { problems: [] });
    expect([r.joins.length, fixes(r.disk).length, r.disk.faults.length]).toEqual([1, 0, 0]);
    expect(r.asked?.text).toBe(SAY);
  }, 120_000);
});
