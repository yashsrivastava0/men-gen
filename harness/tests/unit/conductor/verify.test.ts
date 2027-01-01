import { describe, expect, it } from 'vitest';
import { runVerify } from '../../../src/conductor/effects/verify.ts';
import type { Parts } from '../../../src/conductor/parts.ts';
import type { VerificationRecord } from '../../../src/contracts/index.ts';

/** Live with two screens, of which `placeholders` stand empty, and two journeys. */
function world(placeholders: string[], results: unknown[] = []) {
  const rows: VerificationRecord[] = [];
  const asked: { screens?: string[]; journeys?: string[] }[] = [];
  const model = { screens: { 'SCR-001': {}, 'SCR-002': {} }, removed: [], journeys: { 'FLW-001': { steps: [{ screen: 'SCR-001' }] }, 'FLW-002': { steps: [{ screen: 'SCR-001' }, { screen: 'SCR-002' }] } } };
  const p = {
    memory: { model },
    tasks: { now: () => '' },
    d: {
      paths: { live: '/nowhere', trial: '/nowhere' },
      checks: { whole: async () => ({ verdict: 'pass', steps: [] }), fingerprint: async () => '' },
      trials: {
        buildWeb: async () => ({ ok: true, app: {} }), serve: async () => ({ stop: async () => {} }), startTest: async () => [],
        runTests: async (_: unknown, o: { screens?: string[]; journeys?: string[] }) => { asked.push(o); return { verdict: results.length ? 'did-not-run' : 'pass', results, console: [] }; },
      },
      state: {
        tasks: () => placeholders.map((screen) => ({ status: 'placeholder', screen })),
        publications: () => [{ state: 'recorded', commit: 'c1' }],
        faults: () => [], addVerifications: async (given: VerificationRecord[]) => { rows.push(...given); },
      },
    },
  } as unknown as Parts;
  const job = { key: 'whole:c1', kind: 'verify' as const, whole: true, screens: ['SCR-001', 'SCR-002'], journeys: ['FLW-001', 'FLW-002'] };
  return { run: () => runVerify(p, job), rows, asked, notRun: () => rows.filter((r) => r.verdict === 'did-not-run').map((r) => r.item) };
}

describe('a check of the app that has placeholders (design 4.11, 7.18)', () => {
  it('tries what can be tried and lists the rest as not run, never as passed', async () => {
    const w = world(['SCR-002']);
    expect(await w.run()).toMatchObject({ ok: true, ran: true });
    expect([w.asked[0]!.screens, w.asked[0]!.journeys]).toEqual([['SCR-001'], ['FLW-001']]);
    expect(w.notRun()).toEqual(['whole-app:SCR-002', 'whole-app:FLW-002']);
  });
  it('with nothing but placeholders it still ends, and says that nothing ran', async () => {
    const w = world(['SCR-001', 'SCR-002']);
    expect(await w.run()).toEqual({ ok: true, ran: true, say: 'did-not-run' });
    expect(w.asked).toEqual([]);
    expect(w.notRun()).toEqual(['whole-app:SCR-001', 'whole-app:SCR-002', 'whole-app:FLW-001', 'whole-app:FLW-002', 'whole:c1']);
  });
});

describe('a test skipped on purpose (a book gap, a world no state can make)', () => {
  const skipped = { id: 'TC-07', title: 'TC-07', screen: 'SCR-001', verdict: 'did-not-run' as const, unsteady: false, ms: 0, message: 'the test was skipped', book_lines: [], guards: [] };
  const passed = { ...skipped, id: 'TC-01', verdict: 'pass' as const, message: undefined };
  it('is listed as not run and does not stop the check of the app', async () => {
    const w = world([], [passed, skipped]);
    expect(await w.run()).toMatchObject({ ok: true, ran: true });
    expect(w.notRun()).toContain('TC-07');
  });
  it('a test that should have run and did not still stops it, and so does a run where nothing ran', async () => {
    expect(await world([], [passed, { ...skipped, message: 'did-not-run: no starting state' }]).run()).toMatchObject({ ran: false });
    expect(await world([], [skipped]).run()).toMatchObject({ ran: false });
  });
});
