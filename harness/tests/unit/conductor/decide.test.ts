/** Table tests for the pure rules of design 4.4, 4.5 and 4.13. */
import { describe, expect, it } from 'vitest';
import type { ChangeRecord, FaultRecord, TaskRecord } from '../../../src/contracts/index.ts';
import { decide } from '../../../src/conductor/decide/index.ts';
import { effective, inOrder } from '../../../src/conductor/decide/priority.ts';
import { oscillating, repair } from '../../../src/conductor/decide/repair.ts';
import { afterTries } from '../../../src/conductor/decide/retry.ts';
import { laneFree, leaseFree, money, slow, startTasks, testsAhead, warmAllows } from '../../../src/conductor/decide/start.ts';
import type { Flight, View } from '../../../src/conductor/decide/view.ts';
import { newDisk, pretendModel, settings } from './pretend.ts';

const T0 = Date.parse('2026-12-27T10:00:00.000Z');
const NOW = T0 + 1000;
const task = (id: string, o: Partial<TaskRecord> = {}): TaskRecord => ({
  id, build: 'b', kind: 'screen', role: 'screen', phase: '4', title: id, screen: null, screens: [], group: null, area: null, status: 'pending', step: '', attempt: 0, priority: 3, place: 0,
  depends_on: [], lease: [`x/${id}/`], holds_lease: false, copy: null, files: [], model_ops: [], base_commit: null, seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0,
  restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [], retry_of: null, change: null, outcome: null, created: new Date(T0).toISOString(), updated: '', ...o, brief: { key: id, ...o.brief },
});
const fault = (id: string, o: Partial<FaultRecord> = {}): FaultRecord => ({
  id, key: id, group: id, screen: null, check: 'c', file: null, symbol: null, code: 'x', message: 'm', expected: null, got: null, book_lines: [], sorted_as: 'app', status: 'open', attempts: 1, first_seen: '', last_seen: '', ...o,
});
const view = (o: Partial<Omit<View, 'run'>> & { run?: Partial<View['run']> } = {}): View => ({
  build: { ...newDisk().build, phase: '4' }, settings: settings(), model: pretendModel(), tasks: [], requests: [], questions: [], faults: [], findings: [], changes: [], revisions: [], verifications: [], ...o,
  run: { flights: [], jobs: [], jobFailures: {}, submitted: [], gateQueue: 0, gateIdle: true, trialQueue: 0, fronts: {}, noRoom: [], outage: null, diskFreeGb: 99, head: 'c1', spentBuild: 0, spentPhase: 0, firstCost: {}, warned: false, lastRun: {}, returnedFiles: [], ...o.run },
});
const flight = (id: string, o: Partial<Flight> = {}): Flight => ({ task: id, attempt: 1, role: 'screen', job: 'screen', seat: true, wantsSeat: false, ...o });
const started = (v: View): string[] => startTasks(v, NOW, false).flatMap((a) => (a.do === 'start' ? [a.task] : []));

describe('tests whose judging did not run', () => {
  const blocked = (o: Partial<TaskRecord> = {}) => task('call-tests:a', { kind: 'tests', role: 'test-writer', status: 'blocked', ...o, brief: { not_run: true, ...o.brief } });
  const does = (t: TaskRecord, run = {}) => decide(view({ tasks: [t], run }), NOW).flatMap((a) => (a.do === 'judge-again' || a.do === 'halt' ? [a.do] : []));
  it('go once more by themselves, and only once', () => {
    expect(does(blocked())).toEqual(['judge-again']);
    expect(does(blocked(), { flights: [flight('call-tests:a')] })).toEqual(['halt']); // its worker stops first
    expect(does(blocked({ retry_of: 'older' }))).toEqual([]);
    expect(does(blocked({ brief: { not_run: false } }))).toEqual([]);
    expect(does(blocked({ brief: { requests: ['req_1'] } }))).toEqual([]); // its asker has an answer already
  });
});

describe('who may start', () => {
  it('one screen of a lane at a time, and never an overlapping lease', () => {
    const v = view({ tasks: [task('a', { group: 'G1', status: 'running', holds_lease: true }), task('b', { group: 'G1' }), task('c', { group: 'G2', lease: ['x/a/deep/'] })] });
    expect([laneFree(v, v.tasks[1]!), leaseFree(v, v.tasks[2]!)]).toEqual([false, false]);
    expect(started(v)).toEqual([]);
  });
  it('a lane is a journey: other journeys run side by side, but never two screens that hand over to each other', () => {
    const steps = (...ids: string[]) => ({ steps: ids.map((screen) => ({ screen })) });
    const model = { ...pretendModel(), journeys: { 'FLW-001': steps('S1', 'S2', 'S3'), 'FLW-002': steps('S4', 'S5'), 'FLW-003': steps('S6', 'S3') } } as unknown as View['model'];
    const screen = (id: string, o: Partial<TaskRecord> = {}) => task(id, { screen: id, group: 'G1', ...o });
    const v = view({ model, tasks: [screen('S1', { status: 'running' }), screen('S3'), screen('S4'), screen('S6'), screen('S2')] });
    // S3 and S2 are of S1's journey; S4 and S6 are of others, all in one group of intake
    expect(v.tasks.slice(1).map((t) => laneFree(v, t))).toEqual([false, true, true, false]);
    const handing = view({ model, tasks: [screen('S6', { status: 'running' }), screen('S3')] });
    expect(laneFree(handing, handing.tasks[1]!)).toBe(false); // another journey, but S6 hands over to S3
  });
  it('a screen that waits for the gate or an answer gives its lane back', () => {
    for (const status of ['publishing', 'waiting'] as const) {
      const v = view({ tasks: [task('a', { group: 'G1', status }), task('b', { group: 'G1' })] });
      expect(laneFree(v, v.tasks[1]!), status).toBe(true);
    }
  });
  it('a job never has more at work than its `parallel`', () => {
    const s = settings();
    s.jobs.screen.parallel = 2;
    const tasks = [task('r', { status: 'running', group: 'G0' }), task('a', { group: 'G1' }), task('b', { group: 'G2' })];
    const front = { screen: { first: 0, last: 0, warmed: true } };
    expect(started(view({ settings: s, tasks, run: { flights: [flight('r')], fronts: front } }))).toEqual(['a']);
    expect(started(view({ settings: s, tasks, run: { flights: [flight('r'), flight('q')], fronts: front } }))).toEqual([]);
    expect(started(view({ settings: s, tasks, run: { flights: [flight('r'), flight('q', { seat: false })], fronts: front } }))).toEqual(['a']);
  });
  it('one worker warms the front, the rest follow with a gap', () => {
    const tasks = ['a', 'b'].map((id) => task(id, { group: id }));
    expect(started(view({ tasks }))).toHaveLength(1);
    const front = (warmed: boolean, last: number) => view({ run: { fronts: { screen: { first: T0, last, warmed } } } });
    expect([warmAllows(front(false, T0), 'screen', NOW), warmAllows(front(true, T0), 'screen', T0 + 3000), warmAllows(front(true, T0), 'screen', NOW)]).toEqual([false, true, false]);
    expect(warmAllows(front(false, T0), 'screen', T0 + 90_000)).toBe(true); // a failed warm-up does not hold everyone
  });
  it('seats: full means nothing new, but a shared fixer still starts, and a returning worker goes first', () => {
    const six = [1, 2, 3, 4, 5, 6].map((n) => flight(`f${n}`));
    const s = settings();
    s.workers.max = 6;
    const tasks = [task('a', { group: 'G1' }), task('s', { kind: 'shared-fix', role: 'shared-fixer' }), ...six.map((f) => task(f.task, { status: 'running', kind: 'fix' }))];
    expect(started(view({ settings: s, tasks, run: { flights: six } }))).toEqual(['s']);
    const back = six.map((f, i) => (i === 0 ? { ...f, seat: false, wantsSeat: true } : f));
    expect(startTasks(view({ settings: s, tasks, run: { flights: back } }), NOW, false)).toEqual([{ do: 'resume', task: 'f1' }, { do: 'start', task: 's', job: 'shared-fixer' }]);
  });
  it('back-pressure stops screens only; low disk and an outage stop everything', () => {
    const tasks = [task('a', { group: 'G1' }), task('t', { kind: 'tests', role: 'test-writer' })];
    expect(slow(view({ run: { gateQueue: 9 } }))).toBe(true);
    expect(started(view({ tasks, run: { gateQueue: 9 } }))).toEqual(['t']);
    expect(started(view({ tasks, run: { diskFreeGb: 1 } }))).toEqual([]);
    expect(started(view({ tasks, run: { outage: { since: T0, until: NOW + 1 } } }))).toEqual([]);
  });
  it('tests stay at most two screens ahead of their lane', () => {
    const pair = (n: number, status: TaskRecord['status']) => [task(`t${n}`, { kind: 'tests', role: 'test-writer', screen: `S${n}`, group: 'G1', status }), task(`s${n}`, { screen: `S${n}`, group: 'G1', depends_on: [`t${n}`] })];
    const v = view({ tasks: [...pair(1, 'done'), ...pair(2, 'done'), ...pair(3, 'pending')] });
    expect(testsAhead(v, v.tasks[4]!)).toBe(false);
    expect(testsAhead({ ...v, tasks: v.tasks.map((t) => (t.id === 's1' ? { ...t, status: 'done' } : t)) }, v.tasks[4]!)).toBe(true);
  });
  it('money: fits, waits for calls in flight, then pauses', () => {
    const at = (spentBuild: number, held: boolean) => money(view({ run: { spentBuild, firstCost: { screen: 600_000 }, flights: held ? [flight('a')] : [] } }), 'screen');
    expect([at(59_000_000, false), at(59_000_000, true), at(59_900_000, false)]).toEqual(['fits', 'wait', 'pause']);
  });
});

describe('order', () => {
  it('a test takes the level of the screen that waits for it, and age lifts what waits long', () => {
    const v = view({ tasks: [task('t', { kind: 'tests' }), task('h', { depends_on: ['t'], brief: { hard: true } }), task('r', { kind: 'review' })] });
    expect([effective(v, v.tasks[0]!, NOW), effective(v, v.tasks[2]!, NOW), effective(v, v.tasks[2]!, T0 + 50 * 60_000)]).toEqual([2, 5, 0]);
  });
  it('the lane that waited longest goes first', () => {
    const v = view({ tasks: [task('a1', { group: 'G1', status: 'done', brief: { started_at: 9 } }), task('a2', { group: 'G1' }), task('b1', { group: 'G2' })] });
    expect(inOrder(v, v.tasks.slice(1), NOW).map((t) => t.id)).toEqual(['b1', 'a2']);
  });
});

describe('tries and repair', () => {
  const s = settings();
  it('one failure again, two the strong model, three a stand-in or failed; a wrong test gives the tries back', () => {
    const at = (n: number, o: Partial<TaskRecord> = {}) => afterTries(task('a', { screen: 'S', tries: { f: n }, ...o }), [fault('f')], s).next;
    expect([at(1), at(2), at(3), at(3, { kind: 'kit' }), at(3, { change: 'chg_1' })]).toEqual(['again', 'strong', 'stand-in', 'failed', 'failed']);
    expect(at(1, { done_failures: 6 })).toBe('stand-in');
    expect(afterTries(task('a', { screen: 'S', tries: { f: 2 } }), [fault('f', { sorted_as: 'test' })], s).next).toBe('tests');
    expect(afterTries(task('a', { screen: 'S', tries: { f: 2 } }), [fault('f', { sorted_as: 'book' })], s).next).toBe('book');
    // the test writer looked once and left the test: the same fault is not sent to it again
    expect(afterTries(task('a', { screen: 'S', tries: { f: 2 } }), [fault('f', { sorted_as: 'test' })], s, true).next).toBe('strong');
  });
  it('a shared fault stops the screen faults that touch its file; other screens get one fixer each', () => {
    const kit = 'frontend/kit/Button.tsx';
    const faults = [fault('1', { group: 'g', file: kit, screen: 'SCR-001' }), fault('2', { group: 'g', file: kit, screen: 'SCR-002' }), fault('3', { file: kit, screen: 'SCR-003' }), fault('4', { file: 'q', screen: 'SCR-006' }), fault('5', { file: 'r', screen: 'SCR-006' })];
    const made = repair(view({ faults })).flatMap((a) => (a.do === 'create' ? [a.task] : []));
    expect(made.map((t) => t.key)).toEqual(['shared-fix:look#1', 'fix:SCR-006#1']);
    expect(made[1]!.brief!.faults).toEqual(['4', '5']);
    expect(slow(view({ faults }))).toBe(true);
  });
  it('a fault group out of attempts is closed as unfixed', () => {
    expect(repair(view({ faults: [fault('1', { attempts: 5, screen: 'SCR-001' })] }))).toEqual([{ do: 'close-faults', faults: ['1'], status: 'unfixed' }]);
  });
  const repaired = (key: string, faults: string[]) => task(key, { kind: 'fix', role: 'fixer', phase: '5', status: 'done', brief: { key, faults } });
  const gone = (id: string, o: Partial<FaultRecord> = {}) => fault(id, { screen: 'SCR-002', attempts: 0, ...o });
  const inPhase5 = (faults: FaultRecord[], tasks: TaskRecord[]) => repair(view({ build: { ...newDisk().build, phase: '5' }, faults, tasks }));
  it('a fault that is found again under a new id after every repair is given up too', () => {
    const limit = settings().repairs.per_group;
    const before = Array.from({ length: limit }, (_, i) => gone(`f${i}`, { key: 'same', status: 'fixed' }));
    const now = gone('again', { key: 'same' });
    const rounds = before.map((f, i) => repaired(`fix:other#${i + 1}`, [f.id]));
    expect(inPhase5([...before, now], rounds)).toEqual([{ do: 'close-faults', faults: ['again'], status: 'unfixed' }]);
    expect(inPhase5([...before, now], rounds.slice(1))).toMatchObject([{ do: 'create', task: { kind: 'fix', screen: 'SCR-002' } }]);
  });
  it('a screen that fails on something else after every repair is given up before the first preview, and only there', () => {
    const rounds = Array.from({ length: settings().repairs.per_screen }, (_, i) => repaired(`fix:SCR-002#${i + 1}`, [`old${i}`]));
    expect(inPhase5([gone('new')], rounds)).toEqual([{ do: 'close-faults', faults: ['new'], status: 'unfixed' }]);
    expect(inPhase5([gone('new', { screen: 'SCR-004' })], rounds)).toMatchObject([{ do: 'create', task: { screen: 'SCR-004' } }]);
    const later = rounds.map((t) => ({ ...t, phase: '6' as const }));
    expect(repair(view({ build: { ...newDisk().build, phase: '6' }, faults: [gone('new')], tasks: later }))).toMatchObject([{ do: 'create', task: { screen: 'SCR-002' } }]);
  });
  it('a screen that passes and fails twice freezes the shared part for one strong fixer', () => {
    const row = (verdict: 'pass' | 'fail') => ({ item: 'x', check: 'recheck', screen: 'SCR-001', verdict, unsteady: false, fingerprint: '', commit: '', at: '' });
    const v = view({ verifications: [row('pass'), row('fail'), row('pass'), row('fail')], faults: [fault('1', { file: 'shared/rules/a.ts', screen: 'SCR-001' })] });
    expect(oscillating(v)).toEqual({ file: 'shared/rules/a.ts', screens: ['SCR-001'] });
    expect(repair(v)).toMatchObject([{ do: 'create', task: { key: 'freeze:shared/rules/a.ts', area: 'behaviour' } }]);
    expect(oscillating({ ...v, verifications: v.verifications.slice(0, 2) })).toBeNull();
  });
});

describe('the build as a whole', () => {
  it('paused starts nothing but lets the gate finish; the cap pauses; same input, same answer', () => {
    const paused = view({ build: { ...newDisk().build, phase: '4', status: 'paused' }, run: { gateQueue: 1 } });
    expect(decide(paused, NOW)).toEqual([{ do: 'gate' }]);
    expect(decide(view({ run: { spentBuild: 60_000_000 } }), NOW).at(-1)).toMatchObject({ do: 'pause' });
    expect(decide(view(), NOW)).toEqual(decide(view(), NOW));
  });
  it('a failed dependency blocks its task, and a stopped task always offers a way out', () => {
    const v = view({ build: { ...newDisk().build, phase: '2a' }, tasks: [task('art', { kind: 'art-direction', phase: '2a', status: 'failed' }), task('rules', { kind: 'rules', phase: '2a', depends_on: ['art'] })] });
    expect(decide(v, NOW)).toMatchObject([{ do: 'end', task: 'rules', status: 'blocked' }]);
    const next = { ...v, tasks: [v.tasks[0]!, { ...v.tasks[1]!, status: 'blocked' as const, brief: { key: 'rules', blocked_by: 'dependency' } }] };
    expect(decide(next, NOW)).toMatchObject([{ do: 'ask', ask: { id: 'task:art', options: ['Try again', 'Stop'] } }]);
  });
  it('finished work that is held up asks with the reason, not with what its worker said about the finished work', () => {
    const outcome = { kind: 'done' as const, say: 'Built the order page.', notes: null, commit: null };
    const stopped = task('s', { kind: 'screen', screen: 'SCR-001', group: 'G1', status: 'blocked', outcome, brief: { key: 's', blocked_by: 'task', why: 'A check could not run.' } });
    const asks = decide(view({ build: { ...newDisk().build, phase: 'preview1' }, tasks: [stopped] }), NOW).flatMap((a) => (a.do === 'ask' && a.ask.id === 'task:s' ? [a.ask.text] : []));
    expect(asks).toHaveLength(1);
    expect(asks[0]).toMatch(/stopped\. A check could not run\.$/);
  });
  it('the recommended way out of a screen: again, but a placeholder when the worker said it cannot', () => {
    const offered = (outcome: TaskRecord['outcome']) => decide(view({ build: { ...newDisk().build, phase: 'preview1' }, tasks: [task('s', { kind: 'screen', screen: 'SCR-001', group: 'G1', status: 'needs_user', outcome })] }), NOW)
      .flatMap((a) => (a.do === 'ask' && a.ask.id === 'task:s' ? [a.ask.options] : []));
    expect(offered(null)).toEqual([['Try again', 'Leave a placeholder', 'Stop']]);
    expect(offered({ kind: 'cannot', say: 'No.', notes: null, commit: null })).toEqual([['Try again', 'Leave a placeholder', 'Stop']]);
  });
});

describe('the check of the published app', () => {
  const journeys = Object.keys(pretendModel().journeys).map((id) => task(`journey:${id}`, { kind: 'journey-tests', phase: '5', status: 'done' }));
  const checks = (run: Partial<View['run']>) => decide(view({ build: { ...newDisk().build, phase: '5' }, tasks: journeys, run: { head: 'c2', ...run } }), NOW).flatMap((a) => (a.do === 'job' ? [a.job.key] : []));
  it('waits until the gate has written down the new commit, or the old one would be checked for nothing', () => {
    expect(checks({})).toEqual(['whole:c2']);
    expect(checks({ gateIdle: false })).toEqual([]);
    expect(checks({ submitted: ['journey:FLW-001'] })).toEqual([]);
  });
  it('runs alone: two of them would wipe each other\'s data', () => {
    expect(checks({ jobs: ['whole:c1'] })).toEqual([]);
    expect(checks({ jobs: ['recheck:3'] })).toEqual([]);
    expect(checks({ jobs: ['requests'] })).toEqual(['whole:c2']);
  });
});

describe('a change that waits for its answer', () => {
  // a job for it every tick keeps the conductor from resting: the build never says it needs a person, and a command never ends
  it.each(['preview1', '6', 'preview2'] as const)('in phase %s nothing is run for it until the answer is there', (phase) => {
    const changes = [{ id: 'chg_1', status: 'asking' }, { id: 'chg_2', status: 'queued' }] as ChangeRecord[];
    const question = (answer: string | null) => ({ id: 'q_chg_1', task: null, text: 'Which?', options: ['A', 'B'], answer, asked: '', answered: null });
    const planned = (answer: string | null) => decide(view({ build: { ...newDisk().build, phase }, changes, questions: [question(answer)] }), NOW);
    const jobs = (answer: string | null) => planned(answer).flatMap((a) => (a.do === 'job' ? [a.job.key] : []));
    expect(jobs(null)).not.toContain('changes');
    expect(planned(null).some((a) => a.do === 'phase' || a.do === 'finish')).toBe(false);
    expect(jobs('A')).toContain('changes');
  });
});
