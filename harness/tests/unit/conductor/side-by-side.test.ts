/** How many screens of the 20-screen sample book the scheduler writes at once (D5 asks for 4 or more). */
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pickExamples, pickHardScreen, planGroups } from '../../../src/app-model/index.ts';
import { startTasks } from '../../../src/conductor/decide/start.ts';
import type { View } from '../../../src/conductor/decide/view.ts';
import { phase3, phase4 } from '../../../src/conductor/phases/screens.ts';
import type { AppModel, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { readBook } from '../../../src/intake/read-book.ts';
import { newDisk, settings } from './pretend.ts';

const BOOK = join(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');

async function boxByBox(): Promise<AppModel> {
  const read = await readBook(BOOK, 20_000_000);
  if (!read.book) throw new Error('the sample book could not be read');
  const made = convertBook(read.book, { bookHash: read.bookHash, answers: { country: 'DE', currency: 'EUR' }, assets: {}, taste: undefined }).model;
  const groups = planGroups(made);
  const model = { ...made, groups };
  const examples = pickExamples(model);
  return { ...model, examples, hard_screen: pickHardScreen({ ...model, examples }) };
}

const record = (key: string, o: Partial<TaskRecord>): TaskRecord => ({
  id: key, build: 'b', kind: 'screen', role: 'screen', phase: '4', title: key, screen: null, screens: [], group: null, area: null, status: 'pending', step: '', attempt: 0,
  priority: 3, place: 0, depends_on: [], lease: [`frontend/screens/${key}/`], holds_lease: false, copy: null, files: [], model_ops: [], base_commit: null, seen_revision: 0,
  waiting_on: null, conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [],
  retry_of: null, change: null, outcome: null, created: '2027-01-01T00:00:00.000Z', updated: '', ...o, brief: { key, ...o.brief },
});

/** Each round starts all it can (the workers start a few seconds apart), lets them finish, and counts them. */
function rounds(model: AppModel): number[] {
  const base: View = {
    build: { ...newDisk().build, phase: '4' }, settings: settings(), model, tasks: [], requests: [], questions: [], faults: [], findings: [], changes: [], revisions: [], verifications: [],
    run: { flights: [], jobs: [], jobFailures: {}, submitted: [], gateQueue: 0, gateIdle: true, trialQueue: 0, fronts: { screen: { first: 0, last: 0, warmed: true } }, noRoom: [], outage: null, diskFreeGb: 99, head: 'c1', spentBuild: 0, spentPhase: 0, firstCost: {}, warned: false, lastRun: {}, returnedFiles: [] },
  };
  let tasks = phase4.plan(base).tasks.map((t) => record(t.key, {
    kind: t.kind, role: t.role, screen: t.screen ?? null, group: t.group ?? null, place: t.place ?? 0, depends_on: t.after ?? [], brief: t.brief ?? {}, status: t.kind === 'tests' ? 'done' : 'pending',
  }));
  const out: number[] = [];
  let now = Date.parse('2027-01-01T00:00:10.000Z');
  while (tasks.some((t) => t.status === 'pending') && out.length < 30) {
    const front = { screen: { first: 0, last: 0, warmed: true } };
    for (let started = true; started;) {
      const flights = tasks.filter((t) => t.status === 'running').map((t) => ({ task: t.id, attempt: 1, role: t.role, job: 'screen' as const, seat: true, wantsSeat: false }));
      const next = startTasks({ ...base, tasks, run: { ...base.run, flights, fronts: front } }, now, false).flatMap((a) => (a.do === 'start' ? [a.task] : []));
      tasks = tasks.map((t) => (next.includes(t.id) ? { ...t, status: 'running', holds_lease: true } : t));
      started = next.length > 0;
      now += 4000;
      front.screen.last = now - 3500;
    }
    out.push(tasks.filter((t) => t.status === 'running').length);
    tasks = tasks.map((t) => (t.status === 'running' ? { ...t, status: 'done', holds_lease: false } : t));
  }
  return out;
}

describe('screens side by side', () => {
  it('writes the 20 screens of Box by Box at least 4 at once', async () => {
    const model = await boxByBox();
    const counts = rounds(model);
    expect(counts.reduce((sum, n) => sum + n, 0)).toBe(Object.keys(model.screens).length - model.examples.length);
    expect(Math.max(...counts), counts.join(', ')).toBeGreaterThanOrEqual(4);
  });
  it('lets a screen wait only for its own tests, and holds new screens while the hardest one stands as a stand-in', async () => {
    const model = await boxByBox();
    const view = { build: { ...newDisk().build, phase: '4' }, settings: settings(), model, tasks: [record(`screen:${model.hard_screen}`, { screen: model.hard_screen, status: 'placeholder' })], questions: [] } as unknown as View;
    const plan = phase4.plan(view);
    for (const t of plan.tasks.filter((x) => x.kind === 'screen')) expect(t.after).toEqual([`tests:${t.screen}`]);
    expect([plan.holdScreens !== null, plan.asks.map((a) => a.id)]).toEqual([true, ['hard-screen']]);
  });
  it('makes the first example alone, then the others, and the tests of the rest meanwhile', async () => {
    const model = await boxByBox();
    const [first, ...others] = model.examples;
    const view = (tasks: TaskRecord[]) => ({ build: { ...newDisk().build, phase: '3' }, settings: settings(), model, tasks, questions: [], faults: [], findings: [], changes: [], revisions: [], requests: [] }) as unknown as View;
    const after = new Map(phase3.plan(view([])).tasks.map((t) => [t.key, t.after]));
    expect(after.get(`screen:${first}`)).toEqual([`tests:${first}`]);
    for (const id of others) expect(after.get(`screen:${id}`)).toEqual([`tests:${id}`, `screen:${first}`]);
    const isRest = (key: string): boolean => !model.examples.some((id) => key.endsWith(id));
    expect([...after.keys()].some(isRest)).toBe(false); // the examples' own tests go first
    const written = model.examples.map((id) => record(`tests:${id}`, { kind: 'tests', screen: id, phase: '3', status: 'done' }));
    expect(phase3.plan(view(written)).tasks.filter((t) => isRest(t.key)).map((t) => t.kind)).toContain('tests');
    expect(phase3.plan(view(written)).done).toBe(false);
  });
});
