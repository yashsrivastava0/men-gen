/** A screen's tile shows its newest browser picture: the event of src/trial/look.ts carries it as `path`. */
import { expect, it } from 'vitest';
import type { HarnessEvent } from '../../../src/contracts/index.ts';
import { live, newDisk, play } from './pretend.ts';

it('takes the picture of a tile from the path of shot.taken', async () => {
  const l = live(newDisk());
  await play(l);
  l.disk.events.push({ seq: l.disk.events.length + 1, ts: '', type: 'shot.taken', screen: 'SCR-001', data: { path: 'shots/SCR-001/v1-typical-web-small.png' } } as unknown as HarnessEvent);
  expect(l.conductor.snapshot().tiles.find((t) => t.screen === 'SCR-001')!.shot).toBe('shots/SCR-001/v1-typical-web-small.png');
});
