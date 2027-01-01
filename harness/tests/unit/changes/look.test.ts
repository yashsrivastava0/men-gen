import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TaskRecord, TrialService } from '../../../src/contracts/index.ts';
import { createChanges } from '../../../src/changes/index.ts';
import type { ElementShot } from '../../../src/changes/wishes/look-proof.ts';
import { world } from './fakes.ts';

type World = Awaited<ReturnType<typeof world>>;
type Shown = { screen: string; picture: string; element?: ElementShot | null };

/** A trial service that shows what the test says, for the published app and for the changed copy. */
function looks(w: World, show: (changed: boolean, screen: string) => Partial<Shown>) {
  const asked: { screen: string; element: string | undefined; live: boolean }[] = [];
  w.deps.trials.look = (async (o: Parameters<TrialService['look']>[0] & { element?: string }) => {
    const changed = o.appDir !== w.paths.live;
    asked.push({ screen: o.screen, element: o.element, live: !changed });
    const got = { picture: 'same', ...show(changed, o.screen) };
    return { ok: true, picture: { mime: 'image/png' as const, base64: Buffer.from(got.picture).toString('base64') }, text: '', shot: null, problems: [], ...('element' in got ? { element: got.element } : {}) };
  }) as TrialService['look'];
  return asked;
}
async function wishFor(w: World, words: string, at: { screen?: string; element?: string } = {}) {
  const service = createChanges(w.deps);
  await service.wish(words, at);
  for (let i = 0; i < 12; i += 1) {
    for (const t of await service.tick()) await w.add({ ...t, status: 'done' } as Partial<TaskRecord>);
    const q = w.state.questions().at(-1) as unknown as { answer: string | null } | undefined;
    if (q && q.answer === null) await w.state.saveQuestion({ ...q, answer: 'Only here' } as never);
    await w.settleDown();
    await service.idle();
  }
  const change = w.state.changes()[0] as unknown as { id: string; status: string; say: string; proven: string };
  const plan = JSON.parse(await readFile(join(w.paths.state, 'change-plans', `${change.id}.json`), 'utf8')) as { proof: Record<string, unknown> | null };
  return { change, proof: plan.proof };
}
const box = (size: number, picture = 'x'): ElementShot => ({ x: 10, y: 10, width: size, height: size, picture });
const AT = { screen: 'SCR-001', element: 'SCR-001.save' };

describe('a wish about looks is proven changed (design 8.5, B6)', { timeout: 60_000 }, () => {
  it('measures the pointed element, keeps both pictures and says that no test proves it', async () => {
    const w = await world();
    const asked = looks(w, (changed) => ({ picture: changed ? 'new' : 'old', element: box(changed ? 56 : 44) }));
    const { change, proof } = await wishFor(w, 'bigger button', AT);
    expect(asked).toEqual([{ screen: 'SCR-001', element: 'SCR-001.save', live: true }, { screen: 'SCR-001', element: 'SCR-001.save', live: false }]);
    expect(change).toMatchObject({ status: 'done', proven: 'measured', say: expect.stringContaining('No test proves a look') });
    expect(proof).toMatchObject({ compared: 'element', changed: true, screen: 'SCR-001', size: { before: '44 by 44', after: '56 by 56' }, before: `${change.id}-before.png`, after: `${change.id}-after.png` });
    expect(await readFile(join(w.paths.shots, 'SCR-001', `${change.id}-before.png`), 'utf8')).toBe('old');
    expect(await readFile(join(w.paths.shots, 'SCR-001', `${change.id}-after.png`), 'utf8')).toBe('new');
  });

  it('holds the change when the pointed element did not change, even if something else on the screen did', async () => {
    const w = await world();
    looks(w, (changed) => ({ picture: changed ? 'new' : 'old', element: box(44) }));
    const { change } = await wishFor(w, 'bigger button', AT);
    expect(change).toMatchObject({ status: 'held', say: expect.stringContaining('What you pointed at looks the same as before') });
    expect(w.submitted).toEqual([]);
  });

  it('holds the change when the pointed element is gone', async () => {
    const w = await world();
    looks(w, (changed) => ({ element: changed ? null : box(44) }));
    expect((await wishFor(w, 'bigger button', AT)).change).toMatchObject({ status: 'held', say: expect.stringContaining('not on the screen any more') });
  });

  it('compares the whole screen when the element cannot be measured, and says so in the record', async () => {
    const w = await world();
    looks(w, (changed) => ({ picture: changed ? 'new' : 'old' }));
    const { change, proof } = await wishFor(w, 'bigger button', AT);
    expect(change).toMatchObject({ status: 'done', proven: 'measured' });
    expect(proof).toMatchObject({ compared: 'screen', element: 'SCR-001.save' });
    expect(proof).not.toHaveProperty('size');
  });

  it('claims nothing when no picture could be taken', async () => {
    const w = await world(); // the stand-in look has no picture
    const { change, proof } = await wishFor(w, 'rounder corners', { screen: 'SCR-001' });
    expect(change).toMatchObject({ status: 'done', proven: 'not proven', say: expect.stringContaining('could not show by pictures') });
    expect(proof).toBeNull();
  });
});

describe('a look the editor set does not stand for what was asked of one screen', { timeout: 60_000 }, () => {
  /** The screen workers of a wish whose editor did nothing but set the look, which touches every screen. */
  async function screensWorked(words: string, at: { screen?: string } = {}) {
    const all = ['SCR-001', 'SCR-002', 'SCR-003', 'SCR-004'];
    const w = await world({ impact: { screens: all.map((id) => ({ id, why: ['the look changed'] })), look_changed: true } });
    const service = createChanges(w.deps);
    await service.wish(words, at);
    const worked: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      for (const t of await service.tick()) {
        const shared = t.brief?.stage === 'shape';
        if (!shared) worked.push(...(t.screens?.length ? t.screens : [t.screen!]));
        await w.add({ ...t, status: 'done', model_ops: shared ? [{ op: 'look.set', colours: {}, why: words }] : [] } as Partial<TaskRecord>);
      }
      await w.settleDown();
      await service.idle();
    }
    expect(w.state.changes()[0]).toMatchObject({ status: 'done' });
    return worked;
  }

  it('the screen named in the wish gets its worker, the others none', async () => {
    expect(await screensWorked('bigger, warmer buttons on Four page')).toEqual(['SCR-004']);
  });

  it('so does the screen pointed at', async () => {
    expect(await screensWorked('bigger, warmer buttons', { screen: 'SCR-002' })).toEqual(['SCR-002']);
  });

  it('with no screen named the look alone is the change', async () => {
    expect(await screensWorked('warmer colours')).toEqual([]);
  });
});
