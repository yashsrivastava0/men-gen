/** A fault found while a person tries the app is repaired: in preview1, phase 6 and preview2 too (design 4.13, requirement 12). */
import { describe, expect, it, vi } from 'vitest';
import type { FaultRecord, HarnessEvent, Phase, TaskRecord } from '../../../src/contracts/index.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { decide } from '../../../src/conductor/decide/index.ts';
import { repair } from '../../../src/conductor/decide/repair.ts';
import type { View } from '../../../src/conductor/decide/view.ts';
import { startPreview } from '../../../src/conductor/effects/skeleton.ts';
import type { Parts } from '../../../src/conductor/parts.ts';
import { drive, live, newDisk, pretendModel, settings, type Life } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

const NOW = Date.parse('2026-12-27T10:00:01.000Z');
const fault = (id: string, o: Partial<FaultRecord> = {}): FaultRecord => ({
  id, key: id, group: id, screen: 'SCR-002', check: 'preview', file: null, symbol: null, code: 'preview', message: 'TypeError: nothing to read', expected: null, got: null, book_lines: [], sorted_as: 'unsorted', status: 'open', attempts: 0, first_seen: '', last_seen: '', ...o,
});
const view = (phase: Phase, o: Partial<Omit<View, 'run'>>): View => ({
  build: { ...newDisk().build, phase, status: 'needs_user' }, settings: settings(), model: pretendModel(), tasks: [], requests: [], questions: [], faults: [], findings: [], changes: [], revisions: [], verifications: [], ...o,
  run: { flights: [], jobs: [], jobFailures: {}, submitted: [], gateQueue: 0, gateIdle: true, trialQueue: 0, fronts: {}, noRoom: [], outage: null, diskFreeGb: 99, head: 'c1', spentBuild: 0, spentPhase: 0, firstCost: {}, warned: false, lastRun: {}, returnedFiles: [] },
});

/** The pretend state with events that reach their listeners, and a gate that closes faults as the real one does. */
function wired(deps: unknown): ConductorDeps {
  const d = deps as ConductorDeps;
  const listeners = new Set<(e: HarnessEvent) => void>();
  const emit = d.state.emit;
  d.state.emit = (type, data, at) => { emit(type, data, at); for (const l of listeners) l({ type, data } as HarnessEvent); };
  d.state.subscribe = (l) => { listeners.add(l); return () => void listeners.delete(l); };
  // as the real gate does (gate/publication `record`): a task's faults close before the task is done
  const save = d.state.saveTask;
  d.state.saveTask = async (t) => {
    if (t.status === 'done') for (const f of d.state.faults()) if ((t.brief.faults as string[] | undefined)?.includes(f.id)) await d.state.saveFault({ ...f, status: 'fixed' });
    await save(t);
  };
  return d;
}
async function toPreview1(l: Life): Promise<void> {
  for (let turn = 0; turn < 10; turn += 1) {
    await drive(l, l.conductor.start());
    const q = l.disk.questions.find((x) => x.answer === null)!;
    if (q.id === 'preview1') break;
    await drive(l, l.conductor.act({ do: 'answer', question: q.id, text: q.options[0]! }));
  }
  expect(l.disk.build).toMatchObject({ phase: 'preview1', status: 'needs_user' });
}
async function until(l: Life, done: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !done(); i += 1) {
    await l.clock.advance(1000);
    for (let k = 0; k < 4; k += 1) await new Promise((r) => setImmediate(r));
  }
}

describe('faults of the running preview', () => {
  it('a fault of a screen the app does not have is dropped, not repaired', () => {
    expect(decide(view('preview1', { faults: [fault('1', { screen: 'SCR-H02', check: 'TL' })] }), NOW)).toEqual([{ do: 'close-faults', faults: ['1'], status: 'dropped' }]);
  });
  it.each(['preview1', '6', 'preview2'] as const)('become a repair in phase %s', (phase) => {
    expect(decide(view(phase, { faults: [fault('1')] }), NOW)).toMatchObject([{ do: 'create', task: { kind: 'fix', role: 'fixer', phase, screen: 'SCR-002' } }]);
  });

  it('a fault that comes back after every repair is given up after `repairs.per_group` of them', () => {
    const rounds = Array.from({ length: settings().repairs.per_group }, (_, i) => ({ id: `t${i}`, kind: 'fix', phase: 'preview1', status: 'done', screens: [], tries: {}, brief: { key: `fix:SCR-002#${i + 1}`, faults: ['1'] } }) as unknown as TaskRecord);
    expect(repair(view('preview1', { faults: [fault('1')], tasks: rounds }))).toEqual([{ do: 'close-faults', faults: ['1'], status: 'unfixed' }]);
  });

  it.each([
    ['of a screen', 'SCR-002', ['fix', 'SCR-002']],
    ['that names no screen', null, ['shared-fix', null]],
  ] as const)('wake a builder that is waiting for the person, who then waits again: an error %s', async (_name, screen, made) => {
    let d!: ConductorDeps;
    hooks.change = (deps) => { d = wired(deps); };
    const seen: string[] = [];
    const l = live(newDisk(), { worker: (spec) => { if (['fixer', 'shared-fixer'].includes(spec.task.role)) seen.push(l.disk.build.status); return null; } });
    await toPreview1(l);

    await d.state.saveFault(fault('flt_1', { screen }));
    d.state.emit('fault.opened', { fault: 'flt_1' }, screen ? { screen } : {});
    await until(l, () => l.disk.faults.some((f) => f.status === 'fixed') && l.disk.build.status === 'needs_user');
    expect(l.disk.faults.map((f) => f.status)).toEqual(['fixed']);
    expect(l.disk.tasks.filter((t) => t.kind === 'fix' || t.kind === 'shared-fix').map((t) => [t.kind, t.screen, t.status])).toEqual([[...made, 'done']]);
    expect(seen).toEqual(['running']); // so that a crash in the middle comes back paused
    expect(l.disk.build).toMatchObject({ phase: 'preview1', status: 'needs_user' });
    expect(l.disk.questions.find((q) => q.id === 'preview1')!.answer).toBeNull();
  }, 60_000);

  it('one that names no screen of the app goes to the shared fixer, with the lease the place needs', () => {
    const made = (o: Partial<FaultRecord>) => repair(view('preview1', { faults: [fault('1', o)] }));
    const shared = (area: string) => [{ do: 'create', task: { kind: 'shared-fix', role: 'shared-fixer', area, screens: [], brief: { faults: ['1'] } } }];
    expect(made({ screen: null })).toMatchObject(shared('behaviour'));
    expect(made({ screen: 'app' })).toMatchObject(shared('behaviour')); // the fence around the whole app
    expect(made({ screen: 'kit.Button:pressed' })).toMatchObject(shared('look'));
    expect(made({ screen: null, check: 'process' })).toMatchObject(shared('behaviour')); // the preview server stays down
    expect(made({ screen: null, check: 'join:calls_pg' })).toEqual([]); // the join has its own repair
    // the task that holds it works on: no second fixer
    const holder = { id: 't', kind: 'kit', status: 'running', screens: [], tries: { 1: 1 }, brief: {} } as unknown as TaskRecord;
    expect(repair(view('preview1', { faults: [fault('1', { screen: null })], tasks: [holder] }))).toEqual([]);
  });

  it('a preview that cannot be started again leaves no old address behind', async () => {
    const gate = { startPreview: async () => { throw new Error('the server did not start'); } };
    const p = { d: { gate, state: { log: () => {} } }, memory: { previewUrl: 'http://127.0.0.1:5290' } } as unknown as Parts;
    expect(await startPreview(p)).toBeNull();
  });

  it('one that names no screen does not hold back the screen faults beside it', () => {
    const made = repair(view('preview1', { faults: [fault('1', { screen: null }), fault('2')] }));
    expect(made).toMatchObject([{ do: 'create', task: { kind: 'shared-fix' } }, { do: 'create', task: { kind: 'fix', screen: 'SCR-002' } }]);
  });

  it('one that joins a repair already at work is told to its worker, once', async () => {
    let d!: ConductorDeps;
    const heard: string[][] = [];
    hooks.change = (deps) => {
      d = wired(deps);
      d.context.faultNote = async (_task, faults) => faults.map((f) => f.message).join(' ');
      const run = d.runner.run;
      d.runner.run = (spec) => {
        if (spec.task.role !== 'fixer') return run(spec);
        const worker = async () => {
          heard.push(await spec.notes());
          await d.state.saveFault(fault('flt_2', { message: 'a second error' }));
          d.state.emit('fault.opened', { fault: 'flt_2' }, { screen: 'SCR-002' });
          while (!(d.state.task(spec.task.id).brief.faults as string[]).includes('flt_2')) await d.clock.sleep(1000);
          heard.push(await spec.notes(), await spec.notes());
          await d.state.saveTask({ ...d.state.task(spec.task.id), status: 'publishing' });
          await d.gate.submit(spec.task.id);
          return { kind: 'done' as const, why: 'done', used: spec.task.used, lastResults: [] };
        };
        return { conversation: spec.conversation, result: worker(), pause: () => {}, stop: async () => {} };
      };
    };
    const l = live(newDisk());
    await toPreview1(l);
    await d.state.saveFault(fault('flt_1'));
    d.state.emit('fault.opened', { fault: 'flt_1' }, { screen: 'SCR-002' });
    await until(l, () => heard.length === 3 && l.disk.build.status === 'needs_user');
    expect(heard).toEqual([[], ['a second error'], []]);
    expect(l.disk.tasks.filter((t) => t.kind === 'fix')).toHaveLength(1);
    expect(l.disk.faults.map((f) => f.status)).toEqual(['fixed', 'fixed']);
  }, 60_000);
});
