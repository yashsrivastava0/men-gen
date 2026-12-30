/** `brief.strong`, `brief.stop_first`, and one task only for a part two screens fight over (design 4.13, oscillation). */
import { describe, expect, it, vi } from 'vitest';
import type { FaultRecord, TaskRecord, ToolDefinition, WorkerResult } from '../../../src/contracts/index.ts';
import { createRequests } from '../../../src/changes/index.ts';
import { systemClock } from '../../../src/core/index.ts';
import { createModelPort, createPracticeModel } from '../../../src/models/index.ts';
import { createRunner } from '../../../src/runner/index.ts';
import { fakeState, testConfig } from '../models/helpers.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { repair } from '../../../src/conductor/decide/repair.ts';
import { thirdTry } from '../../../src/conductor/decide/retry.ts';
import { startTasks } from '../../../src/conductor/decide/start.ts';
import type { View } from '../../../src/conductor/decide/view.ts';
import { world } from '../changes/fakes.ts';
import { live, newDisk, play, pretendModel, settings } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

const NOW = Date.parse('2026-12-27T10:00:01.000Z');
const FILE = 'shared/rules/a.ts';
const task = (id: string, o: Partial<TaskRecord> = {}): TaskRecord => ({
  id, build: 'b', kind: 'screen', role: 'screen', phase: '4', title: id, screen: null, screens: [], group: null, area: null, status: 'pending', step: '', attempt: 0, priority: 3, place: 0,
  depends_on: [], lease: [`x/${id}/`], holds_lease: false, copy: null, files: [], model_ops: [], base_commit: null, seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0,
  restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [], retry_of: null, change: null, outcome: null, created: '2026-12-27T10:00:00.000Z', updated: '', ...o, brief: { key: id, ...o.brief },
});
const fault = (id: string, screen: string): FaultRecord => ({
  id, key: id, group: 'g', screen, check: 'c', file: FILE, symbol: null, code: 'x', message: 'm', expected: null, got: null, book_lines: [], sorted_as: 'app', status: 'open', attempts: 1, first_seen: '', last_seen: '',
});
const view = (o: Partial<Omit<View, 'run'>>): View => ({
  build: { ...newDisk().build, phase: '4' }, settings: settings(), model: pretendModel(), tasks: [], requests: [], questions: [], faults: [], findings: [], changes: [], revisions: [], verifications: [], ...o,
  run: { flights: [], jobs: [], jobFailures: {}, submitted: [], gateQueue: 0, gateIdle: true, trialQueue: 0, fronts: {}, noRoom: [], outage: null, diskFreeGb: 99, head: 'c1', spentBuild: 0, spentPhase: 0, firstCost: {}, warned: false, lastRun: {}, returnedFiles: [] },
});
const row = (verdict: 'pass' | 'fail') => ({ item: 'x', check: 'recheck', screen: 'SCR-001', verdict, unsteady: false, fingerprint: '', commit: '', at: '' });
const fight = [row('pass'), row('fail'), row('pass'), row('fail')];

describe('brief.strong', () => {
  it('starts the task with the strong job, without telling it that two tries failed', () => {
    const judge = task('judge', { kind: 'tests', role: 'test-writer', screen: 'SCR-001', brief: { strong: true } });
    expect(startTasks(view({ tasks: [judge] }), NOW, false)).toEqual([{ do: 'start', task: 'judge', job: 'fixer-try3' }]);
    expect(thirdTry(judge, settings())).toBe(false);
  });
});

describe('a part that two screens fight over gets one task', () => {
  const faults = [fault('1', 'SCR-001'), fault('2', 'SCR-002')];
  const settler = task('settle', { kind: 'fix', role: 'fixer', status: 'running', holds_lease: true, lease: [FILE], brief: { freeze: { file: FILE } } });

  it('the conductor makes none while the request service has one, and no repair beside it', () => {
    expect(repair(view({ verifications: fight, faults, tasks: [settler] })).filter((a) => a.do === 'create')).toEqual([]);
  });

  it('the request service makes none when the conductor has one', async () => {
    const w = await world();
    const file = 'frontend/kit/Stepper.tsx';
    for (const [i, body] of ['A', 'B', 'A'].entries()) {
      w.history[`k${i}:${file}`] = body;
      w.revisions.push({ kind: 'shared_note', revision: i, commit: `k${i}`, files: [file], requests: [`SCR-00${i + 1}`], at: '' });
    }
    await w.add({ kind: 'shared-fix', role: 'shared-fixer', status: 'running', brief: { frozen: file } });
    expect(await createRequests(w.deps).tick()).toEqual([]);
  });

  it('the conductor’s own task is strong and names who has to stop first', () => {
    const holder = task('holder', { screen: 'SCR-001', status: 'running', holds_lease: true, lease: ['frontend/screens/SCR-001/'] });
    const other = task('other', { screen: 'SCR-007', status: 'running', holds_lease: true, lease: ['frontend/screens/SCR-007/'] });
    expect(repair(view({ verifications: fight, faults, tasks: [holder, other] }))).toMatchObject([{ do: 'create', task: { brief: { frozen: FILE, strong: true, stop_first: ['holder'] } } }]);
  });
});

describe('brief.stop_first', () => {
  it('the named worker is stopped, the settling task goes first, then the stopped one goes on', async () => {
    const disk = newDisk();
    const runs: { key: string; job: string }[] = [];
    let pushed = false;
    hooks.change = (deps) => {
      const d = deps as ConductorDeps;
      const real = d.runner;
      d.runner = {
        run: (spec) => {
          const key = String(spec.task.brief.key);
          runs.push({ key, job: spec.job });
          if (key !== 'screen:SCR-002' || pushed) return real.run(spec);
          // this worker never ends by itself, and a task arrives that needs its screen
          pushed = true;
          const lease = ['frontend/kit/Stepper.tsx', 'frontend/screens/SCR-002/'];
          disk.tasks.push(task('settle', { kind: 'fix', role: 'fixer', build: spec.task.build, phase: spec.task.phase, screens: ['SCR-002'], lease, brief: { freeze: { file: lease[0] }, strong: true, stop_first: [spec.task.id] } }));
          let over: (r: WorkerResult) => void = () => {};
          const result = new Promise<WorkerResult>((r) => (over = r));
          return { conversation: spec.conversation, result, pause: () => {}, stop: async () => over({ kind: 'cancelled', why: 'stopped', used: spec.task.used, lastResults: [] }) };
        },
      };
    };
    const l = live(disk);
    await play(l);
    expect(runs.filter((r) => r.key === 'settle' || r.key === 'screen:SCR-002')).toEqual([
      { key: 'screen:SCR-002', job: 'screen' }, { key: 'settle', job: 'fixer-try3' }, { key: 'screen:SCR-002', job: 'screen' },
    ]);
    expect(disk.build.status).toBe('finished');
    expect(l.overlaps).toEqual([]);
  }, 60_000);
});

describe('the tries of a strong task', () => {
  /** one conversation with the strong job; the task has already failed one fault twice, and `done` fails once more */
  async function ran(try3: boolean): Promise<string> {
    const fake = fakeState();
    const config = testConfig();
    let dones = 0;
    const modelPort = createModelPort({ config, state: fake.state, clock: systemClock, env: {}, random: () => 0.5, practice: createPracticeModel(() => ({ toolCalls: [{ name: 'done', arguments: {} }] })) });
    const t = task('judge', { kind: 'tests', role: 'test-writer', phase: '4', tries: { flt_1: 2 }, brief: { strong: true, try3 } });
    fake.tasks.push(t);
    const done: ToolDefinition = { name: 'done', description: 'done', parameters: { type: 'object', properties: {} }, mode: 'sequential', timeoutMs: 5000, run: async () => ((dones += 1) === 1 ? { text: 'T-1 fails' } : { text: 'pass', ends: 'done' }) };
    const result = await createRunner({ config, state: fake.state, clock: systemClock, modelPort }).run({
      task: t, job: 'fixer-try3', backup: false, conversation: 'cnv_1', tools: [done], context: { system: ['APP', 'ROLE'], group: null, task: 'TASK', hash: 'h', tokens: 1, pictures: [] },
      limits: { turns: 10, cost_micro_usd: 2_000_000, minutes: 5 }, notes: async () => [], onUse: async () => undefined,
    }).result;
    return result.kind;
  }

  it('counts its own tries: only the real third try may fail a third time in one conversation', async () => {
    expect([await ran(false), await ran(true)]).toEqual(['tries_used', 'done']);
  });
});
