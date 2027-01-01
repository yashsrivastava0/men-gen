/** The road from the first preview to the end: phase 6 (changes), "build the backend", and a journey nobody could try. */
import { describe, expect, it, vi } from 'vitest';
import type { ChangeRecord } from '../../../src/contracts/index.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { honestReport, reportText } from '../../../src/web/report.ts';
import { drive, live, newDisk, settings, type Life } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

const open = (l: Life) => l.disk.questions.filter((q) => q.answer === null);
const answerWith = (l: Life, option: number) => drive(l, l.conductor.act({ do: 'answer', question: open(l)[0]!.id, text: open(l)[0]!.options[option]! }));

/** A build that stands at its first preview: the examples are approved, the card is open. */
async function atPreview(): Promise<Life> {
  const l = live(newDisk());
  await drive(l, l.conductor.start());
  await answerWith(l, 0);
  await drive(l, l.conductor.start());
  expect([l.disk.build.phase, open(l).map((q) => q.id)]).toEqual(['preview1', ['preview1']]);
  return l;
}

/** From phase 7 to the end: yes at the second preview. */
async function finish(l: Life): Promise<void> {
  await drive(l, l.conductor.start());
  expect([l.disk.build.phase, open(l)[0]!.id.split(':')[0]]).toEqual(['preview2', 'preview2']);
  await answerWith(l, 0);
  await drive(l, l.conductor.start());
  expect([l.disk.build.status, l.disk.build.store]).toEqual(['finished', 'pg']);
}

describe('after the first preview', () => {
  it('"I want changes" opens phase 6, where the backend can still be built', async () => {
    hooks.change = () => {};
    const l = await atPreview();
    await answerWith(l, 1);
    await drive(l, l.conductor.start());
    expect(l.disk.build).toMatchObject({ phase: '6', status: 'needs_user', paused_because: 'Tell me what to change, or build the backend.' });
    expect(open(l)).toEqual([]);
    expect((await l.conductor.act({ do: 'build-backend' })).ok).toBe(true);
    await finish(l);
  }, 120_000);

  it('a finished change brings the card back in phase 6, and its yes builds the backend', async () => {
    hooks.change = () => {};
    const l = await atPreview();
    await answerWith(l, 1);
    await drive(l, l.conductor.start());
    l.disk.changes.push({ id: 'chg_1', status: 'done' } as ChangeRecord);
    await drive(l, l.conductor.start());
    expect([l.disk.build.phase, open(l).map((q) => q.id)]).toEqual(['6', ['preview1:1']]);
    await answerWith(l, 0);
    await finish(l);
  }, 120_000);

  it('after a change the card is shown once, not the earlier one beside it', async () => {
    hooks.change = () => {};
    const l = await atPreview();
    l.disk.changes.push({ id: 'chg_1', status: 'done' } as ChangeRecord);
    await drive(l, l.conductor.start());
    expect(l.conductor.snapshot().questions.filter((q) => q.answer === null).map((q) => q.id)).toEqual(['preview1:1']);
  }, 120_000);

  it('a plain yes to the first preview in phase 6 also goes on to the backend', async () => {
    hooks.change = () => {};
    const l = await atPreview();
    await answerWith(l, 1);
    await drive(l, l.conductor.start());
    expect((await l.conductor.act({ do: 'approve', what: 'preview1' })).ok).toBe(true);
    await finish(l);
  }, 120_000);

  it('takes no yes to the second preview before it was shown', async () => {
    hooks.change = () => {};
    const l = await atPreview();
    const early = await l.conductor.act({ do: 'approve', what: 'preview2' });
    expect([early.ok, l.disk.build.approvals.preview2]).toEqual([false, null]);
  }, 120_000);

  it('a journey the join could not try is recorded as not run, and the report says so', async () => {
    hooks.change = (deps) => {
      (deps as ConductorDeps).backend.join = async () => ({ ok: true, say: '', not_run: [{ journey: 'FLW-001', why: 'it walks over SCR-004, which is not built' }] });
    };
    const l = await atPreview();
    // an older pass of the journey may not speak for it
    l.disk.verifications.push({ item: 'FLW-001.d1', check: 'whole-app', screen: null, verdict: 'pass', unsteady: false, fingerprint: '', commit: 'c1', at: '' });
    await answerWith(l, 0);
    await finish(l);
    const newest = new Map(l.disk.verifications.map((r) => [r.item, r.verdict]));
    expect([newest.get('FLW-001'), newest.get('FLW-001.d1')]).toEqual(['did-not-run', 'did-not-run']);
    const state = { verifications: () => l.disk.verifications, findings: () => [], faults: () => [], tasks: () => l.disk.tasks, ledger: { spent: () => 0 } as never };
    const text = reportText(honestReport({ conductor: l.conductor, state, config: { live: false, settings: settings() } as never }));
    expect(text).toContain('Journey FLW-001 “Main” was not run: it walks over SCR-004, which is not built');
  }, 120_000);
});
