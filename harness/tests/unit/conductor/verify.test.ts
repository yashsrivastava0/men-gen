import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runVerify } from '../../../src/conductor/effects/verify.ts';
import type { JobSpec } from '../../../src/conductor/decide/view.ts';
import type { Parts } from '../../../src/conductor/parts.ts';
import type { VerificationRecord } from '../../../src/contracts/index.ts';

/** Live with two screens, of which `placeholders` stand empty, and two journeys, those in `written` with a test. */
async function world(placeholders: string[], written = ['FLW-001', 'FLW-002'], later: Record<string, string>[] = [], results: unknown[] = [], asks?: JobSpec) {
  const live = await mkdtemp(join(tmpdir(), 'walk-'));
  for (const id of written) {
    const file = join(live, 'tests', 'journeys', id, 'journey.spec.ts');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, '');
  }
  const rows: VerificationRecord[] = [];
  const asked: { screens?: string[]; journeys?: string[] }[] = [];
  const model = { screens: { 'SCR-001': {}, 'SCR-002': {} }, removed: [], journeys: { 'FLW-001': { steps: [{ screen: 'SCR-001' }] }, 'FLW-002': { steps: [{ screen: 'SCR-001' }, { screen: 'SCR-002' }] } } };
  const p = {
    memory: { model },
    tasks: { now: () => '' },
    d: {
      paths: { live, trial: '/nowhere' },
      checks: { whole: async () => ({ verdict: 'pass', steps: [] }), fingerprint: async () => '' },
      trials: {
        buildWeb: async () => ({ ok: true, app: {} }), serve: async () => ({ stop: async () => {} }), startTest: async () => [],
        runTests: async (_: unknown, o: { screens?: string[]; journeys?: string[] }) => { asked.push(o); return { verdict: results.length ? 'did-not-run' : 'pass', results, console: [] }; },
      },
      state: {
        tasks: () => [...placeholders.map((screen) => ({ status: 'placeholder', screen })), ...later].map((t) => ({ files: [], brief: {}, ...t })), changes: () => [],
        verifications: () => rows,
        publications: () => [{ state: 'recorded', commit: 'c1' }],
        faults: () => [], questions: () => [], log: () => {}, addVerifications: async (given: VerificationRecord[]) => { rows.push(...given); },
      },
    },
  } as unknown as Parts;
  const job: JobSpec = asks ?? { key: 'whole:c1', kind: 'verify', whole: true, screens: ['SCR-001', 'SCR-002'], journeys: ['FLW-001', 'FLW-002'] };
  return { run: () => runVerify(p, job), rows, asked, notRun: () => rows.filter((r) => r.verdict === 'did-not-run').map((r) => r.item) };
}

describe('a check of the app that has placeholders (design 4.11, 7.18)', () => {
  it('tries what can be tried and lists the rest as not run, never as passed', async () => {
    const w = await world(['SCR-002']);
    expect(await w.run()).toMatchObject({ ok: true, ran: true });
    expect([w.asked[0]!.screens, w.asked[0]!.journeys]).toEqual([['SCR-001'], ['FLW-001']]);
    expect(w.notRun()).toEqual(['whole-app:SCR-002', 'whole-app:FLW-002', 'FLW-002']);
  });
  it('with nothing but placeholders it still ends, and says that nothing ran', async () => {
    const w = await world(['SCR-001', 'SCR-002']);
    expect(await w.run()).toEqual({ ok: true, ran: true, say: 'did-not-run' });
    expect(w.asked).toEqual([]);
    expect(w.notRun()).toEqual(['whole-app:SCR-001', 'whole-app:SCR-002', 'whole-app:FLW-001', 'whole-app:FLW-002', 'FLW-001', 'FLW-002', 'whole:c1']);
  });
  it('a journey nobody wrote a test for is not run, although another one has a test', async () => {
    const w = await world([], ['FLW-001']);
    await w.run();
    expect(w.asked[0]!.journeys).toEqual(['FLW-001']);
    expect(w.notRun()).toEqual(['whole-app:FLW-002', 'FLW-002']);
  });
  it.each([
    ['no journey has a test', [] as string[]],
    ['the other one walks over a placeholder', ['SCR-002']],
  ])('goes on but never passes when no journey can be walked and %s', async (_, placeholders) => {
    const w = await world(placeholders, []);
    expect(await w.run()).toMatchObject({ ok: true, ran: true, say: 'did-not-run' });
    expect(w.notRun()).toEqual(expect.arrayContaining(['FLW-001', 'FLW-002', 'whole:c1']));
  });
  it('a screen that was built after its placeholder is tried again', async () => {
    const w = await world(['SCR-002'], undefined, [{ kind: 'screen', status: 'done', screen: 'SCR-002' }, { kind: 'tests', status: 'done', screen: 'SCR-001' }]);
    await w.run();
    expect(w.asked[0]!.journeys).toEqual(['FLW-001', 'FLW-002']);
    expect(w.notRun()).toEqual([]);
  });
});

describe('a test skipped on purpose (a book gap, a world no state can make)', () => {
  const skipped = { id: 'TC-07', title: 'TC-07', screen: 'SCR-001', verdict: 'did-not-run' as const, unsteady: false, ms: 0, message: 'the test was skipped', book_lines: [], guards: [] };
  const passed = { ...skipped, id: 'TC-01', verdict: 'pass' as const, message: undefined };
  it('is listed as not run and does not stop the check of the app', async () => {
    const w = await world([], undefined, [], [passed, skipped]);
    expect(await w.run()).toMatchObject({ ok: true, ran: true });
    expect(w.notRun()).toContain('TC-07');
  });
  it('a test that should have run and did not still stops it, and so does a run where nothing ran', async () => {
    expect(await (await world([], undefined, [], [passed, { ...skipped, message: 'did-not-run: no starting state' }])).run()).toMatchObject({ ran: false });
    expect(await (await world([], undefined, [], [skipped])).run()).toMatchObject({ ran: false });
  });
});

describe('a look again after a shared change', () => {
  const row = (screen: string, verdict: 'pass' | 'fail', fingerprint = '', check = 'gate.screen') => ({ item: screen, check, screen, verdict, unsteady: false, fingerprint, commit: 'c0', at: '' });
  const again = { key: 'recheck:6', kind: 'verify' as const, screens: ['SCR-001', 'SCR-002'] };

  it('tries only the screens that depend on something new, and names the others as standing', async () => {
    const w = await world([], [], [], [{ id: 'T-1', title: 'opens', screen: 'SCR-002', verdict: 'pass', unsteady: false, book_lines: [], guards: [] }], again);
    w.rows.push(row('SCR-001', 'pass'), row('SCR-002', 'pass', 'what it was'));
    await w.run();
    expect(w.asked.map((o) => o.screens)).toEqual([['SCR-002']]);
    expect(w.rows.filter((r) => r.item.startsWith('recheck:6')).map((r) => [r.item, r.verdict])).toContainEqual(['recheck:6:SCR-001', 'pass']);
  });
  it('builds nothing when nothing changed for any of them, and a later failure makes a pass worth nothing', async () => {
    const w = await world([], [], [], [], again);
    w.rows.push(row('SCR-001', 'pass'), row('SCR-002', 'pass'));
    expect(await w.run()).toMatchObject({ ran: true, say: 'pass' });
    expect(w.asked).toEqual([]);
    w.rows.push(row('SCR-002', 'fail', '', 'recheck'));
    await w.run();
    expect(w.asked.map((o) => o.screens)).toEqual([['SCR-002']]);
  });
});
