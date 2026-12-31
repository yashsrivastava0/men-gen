import { describe, expect, it } from 'vitest';
import type { AppModel, TaskRecord, Verdict } from '../../../src/contracts/index.ts';
import { createChanges, routeDone } from '../../../src/changes/index.ts';
import { world } from './fakes.ts';

/** A world whose trials answer what the test says. */
async function judging(verdict: Verdict, task: Partial<TaskRecord>, options: Parameters<typeof world>[0] = {}) {
  const w = await world(options);
  const steps: string[] = [];
  Object.assign(w.deps.workspace, { syncCopy: async (_t: unknown, from: string) => void steps.push(`sync ${from}`), applyFiles: async (from: string, to: string) => void steps.push(`apply ${from} ${to}`), commitAll: async (dir: string) => { steps.push(`commit ${dir}`); return 'c9'; } });
  w.deps.checks = {
    check: async () => ({ verdict: 'pass', steps: [], text: '' }), lintTests: async () => [],
    faultsOf: () => [{ key: 'SCR-001|T-1', group: 'g', screen: 'SCR-001', check: 'T-1', file: null, symbol: null, code: 'x', message: 'm', expected: null, got: null, book_lines: [], sorted_as: 'app' }],
  } as never;
  w.deps.trials = {
    buildWeb: async () => ({ ok: true, app: {} }), serve: async () => ({ stop: async () => void steps.push('stop') }), startTest: async () => [],
    runTests: async () => ({ verdict, results: [{ id: 'T-1', title: 'saves', screen: 'SCR-001', verdict, unsteady: false, ms: 1, book_lines: [], guards: [] }], console: [] }),
  } as never;
  const t = await w.add({ screen: 'SCR-001', change: 'chg_1', copy: '/copy', files: [{ path: 'a', action: 'write', sha256: null }], brief: { change_copy: '/change' }, ...task });
  const gate = routeDone(w.deps.gate, createChanges(w.deps), w.deps.state);
  return { w, steps, id: t.id, answer: await gate.submit(t.id) };
}

describe('a task inside a change', { timeout: 60_000 }, () => {
  it('is judged on the change copy, committed there, and never sent to the gate', async () => {
    const { w, steps, id, answer } = await judging('pass', {});
    expect(answer).toMatchObject({ verdict: 'pass', commit: 'c9' });
    expect(steps).toEqual(['sync /change', 'stop', 'apply /copy /change', 'commit /change']);
    expect(w.submitted).toEqual([]);
    expect(w.state.task(id)).toMatchObject({ status: 'done', holds_lease: false });
  });
  it('a failure counts one try for its fault and commits nothing', async () => {
    const { w, steps, id, answer } = await judging('fail', {});
    expect(answer.verdict).toBe('fail');
    expect(Object.values(w.state.task(id).tries)).toEqual([1]);
    expect(w.state.task(id)).toMatchObject({ status: 'running', done_failures: 1 });
    expect(steps).not.toContain('commit /change');
  });
  it('tests that did not run are no pass and cost no try', async () => {
    const { w, id, answer } = await judging('did-not-run', {});
    expect(answer.verdict).toBe('did-not-run');
    expect(w.state.task(id).done_failures).toBe(0);
  });
  it('new tests that already pass on the version before the change are refused', async () => {
    expect((await judging('pass', { role: 'test-writer' })).answer).toMatchObject({ verdict: 'fail', text: expect.stringContaining('already passes on the version before') });
    expect((await judging('fail', { role: 'test-writer' })).answer.verdict).toBe('pass');
  });
  it('tests of a screen the change adds are not asked to fail on a version that has no such screen', async () => {
    const added = { after: (m: AppModel) => { m.screens['SCR-009'] = { ...m.screens['SCR-001']!, id: 'SCR-009' }; } };
    expect((await judging('pass', { role: 'test-writer', screen: 'SCR-009' }, added)).answer.verdict).toBe('pass');
  });
  it('a shared fixer that renames an export while screens are built never reaches the gate', async () => {
    const w = await world();
    await w.put(`${w.paths.work}/fix`, 'frontend/kit/Button.tsx', 'export const PressButton = () => null;\n');
    const files = [{ path: 'frontend/kit/Button.tsx', action: 'write' as const, sha256: null }];
    const t = await w.add({ role: 'shared-fixer', phase: '4', copy: `${w.paths.work}/fix`, files });
    const gate = routeDone(w.deps.gate, createChanges(w.deps), w.deps.state);
    expect(await gate.submit(t.id)).toMatchObject({ verdict: 'fail', text: expect.stringContaining('Button') });
    expect(w.submitted).toEqual([]);
    expect((await gate.submit((await w.add({ role: 'shared-fixer', phase: '6', copy: `${w.paths.work}/fix`, files })).id)).verdict).toBe('pass');
  });
});
