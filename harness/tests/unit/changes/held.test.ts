/** A change on hold is a question with two buttons; the conductor acts on the answer, so every page and the CLI can. */
import { describe, expect, it } from 'vitest';
import { createChanges } from '../../../src/changes/index.ts';
import { act } from '../../../src/conductor/actions.ts';
import type { Parts } from '../../../src/conductor/parts.ts';
import type { QuestionRecord, TaskRecord, UserAction } from '../../../src/contracts/index.ts';
import { world } from './fakes.ts';

async function heldChange(atGate: (w: Awaited<ReturnType<typeof world>>, task: TaskRecord) => Promise<void> = async () => undefined) {
  let ok = false;
  const w = await world({ gate: async (task) => { await atGate(w, task); return { verdict: ok ? 'pass' : 'fail' }; } });
  const build = w.state.build() as unknown as Record<string, unknown>;
  Object.assign(w.state, { saveBuild: async (more: object) => void Object.assign(build, more) });
  const service = createChanges(w.deps);
  const p = { d: { state: w.state, changes: service }, tasks: { now: () => '2027-01-01T00:00:00Z' }, memory: {} } as unknown as Parts;
  async function drive() {
    for (let i = 0; i < 12; i += 1) {
      for (const t of await service.tick()) await w.add({ ...t, status: 'done' });
      await w.settleDown();
      await service.idle();
    }
  }
  const { id } = await service.wish('show how long each task takes');
  await drive();
  const questions = () => w.state.questions() as unknown as QuestionRecord[];
  return {
    w, id, build, drive, questions, press: (a: UserAction) => act(p, a), service, fix: () => { ok = true; },
    open: () => questions().filter((q) => q.answer === null),
    status: () => (w.state.changes()[0] as unknown as { status: string }).status,
  };
}

describe('a change on hold', { timeout: 60_000 }, () => {
  it('asks "Try again" or "Drop it", and takes nothing else', async () => {
    const h = await heldChange();
    expect(h.status()).toBe('held');
    expect(h.open()).toMatchObject([{ id: `held:${h.id}:1`, task: null, options: ['Try again', 'Drop it'], text: expect.stringContaining('on hold') }]);
    expect(await h.press({ do: 'answer', question: `held:${h.id}:1`, text: 'hm' })).toMatchObject({ ok: false });
    expect(h.open()).toHaveLength(1);
  });

  it('"Try again" runs it from the start, to a new version', async () => {
    const h = await heldChange();
    h.fix();
    Object.assign(h.build, { status: 'needs_user' });
    expect(await h.press({ do: 'answer', question: `held:${h.id}:1`, text: 'Try again' })).toEqual({ ok: true, say: 'Trying it again.' });
    expect([h.status(), h.build['status'], h.open().length]).toEqual(['queued', 'running', 0]);
    await h.drive();
    expect([h.status(), h.build['app_version']]).toEqual(['done', 'v2']);
  });

  it('takes the faults of its copy with it: the app does not have them, so nothing is repaired', async () => {
    const h = await heldChange(async (w, task) => {
      for (const [id, first_seen] of [['flt_old', '2000-01-01T00:00:00Z'], ['flt_new', w.deps.clock.now().toISOString()]]) await w.state.saveFault({ id, status: 'open', first_seen } as never);
      Object.assign(task.tries, { flt_old: 1, flt_new: 1 }); // as gate/faults counts them
    });
    expect(h.status()).toBe('held');
    expect((h.w.state.faults() as unknown as { id: string; status: string }[]).map((f) => [f.id, f.status])).toEqual([['flt_old', 'open'], ['flt_new', 'dropped']]);
  });

  it('held a second time, it asks again; "Drop it" ends it', async () => {
    const h = await heldChange();
    await h.press({ do: 'answer', question: `held:${h.id}:1`, text: 'Try again' });
    await h.drive();
    expect(h.open().map((q) => q.id)).toEqual([`held:${h.id}:2`]);
    expect(await h.press({ do: 'answer', question: `held:${h.id}:2`, text: 'Drop it' })).toMatchObject({ ok: true });
    expect([h.status(), h.build['app_version'], h.open().length]).toEqual(['cancelled', 'v1', 0]);
  });

  it('while the backend is being built, "Try again" waits for a preview', async () => {
    const h = await heldChange();
    Object.assign(h.build, { phase: '7' });
    expect(await h.press({ do: 'answer', question: `held:${h.id}:1`, text: 'Try again' })).toMatchObject({ ok: false, say: expect.stringContaining('next preview') });
    expect([h.status(), h.open().length]).toEqual(['held', 1]);
  });
});
