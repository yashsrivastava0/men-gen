/** A wish may ask for another of a screen's layouts: one operation, and only that screen is written again (M2). */
import { describe, expect, it } from 'vitest';
import { createChanges } from '../../../src/changes/index.ts';
import { indexOf, readByRules } from '../../../src/changes/wishes/read-wish.ts';
import type { AppModel, ChangeRecord, TaskRecord } from '../../../src/contracts/index.ts';
import { smallModel, world } from './fakes.ts';

/** SCR-001 "One page" has two layouts, the first in use */
function offering(): AppModel {
  const model = smallModel();
  const layout = (name: string) => ({ name, idea: `${name} leads` });
  Object.assign(model.screens['SCR-001']!, { layout: 'SCR-001.layout.A', layouts: { 'SCR-001.layout.A': layout('Door sheet'), 'SCR-001.layout.B': layout('Code card') } });
  return model;
}
const read = (wish: string, at: string | null = null) => readByRules({ wish, at_screen: at, at_element: null } as ChangeRecord, offering(), null);
const chosen = { op: 'layout.set', screen: 'SCR-001', choose: 'SCR-001.layout.B' };

describe('a wish for another layout', () => {
  it('is read without a model: the other one of the screen, or one by its name', () => {
    for (const wish of ['use the other layout on the One page screen', 'use the Code card layout']) {
      expect(read(wish)).toMatchObject({ kind: 'look', screens: ['SCR-001'], operations: [chosen] });
    }
    expect(read('another layout please', 'SCR-001').operations).toMatchObject([chosen]);
    // the one in use is not a change, and a screen with one layout has no other
    expect(read('use the Door sheet layout').operations).toEqual([]);
    expect(read('use the other layout on the Two page screen').operations).toEqual([]);
  });

  it('is offered to the model that reads wishes', () => {
    expect(indexOf(offering())).toContain('layouts of SCR-001: SCR-001.layout.A (in use) "Door sheet" Door sheet leads; SCR-001.layout.B "Code card"');
  });

  it('goes to a screen worker only: no shared parts and no new tests', { timeout: 60_000 }, async () => {
    const w = await world();
    w.setModel(offering());
    const service = createChanges(w.deps);
    await service.wish('use the other layout on the One page screen');
    const seen: Partial<TaskRecord>[] = [];
    for (let i = 0; i < 12; i += 1) {
      for (const t of await service.tick()) { seen.push(t); await w.add({ ...t, status: 'done' }); }
      await w.settleDown();
      await service.idle();
    }
    expect(seen.map((t) => [t.role, t.screen, t.brief!.stage])).toEqual([['screen', 'SCR-001', 'screens']]);
    expect(w.applied).toMatchObject([chosen]);
    expect(w.state.changes()[0]).toMatchObject({ status: 'done' });
  });
});
