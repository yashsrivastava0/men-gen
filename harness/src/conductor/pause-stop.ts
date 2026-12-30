/** Pause, resume and stop (design 4.14). The flag is saved first, so a restart keeps it. */
import type { Parts } from './parts.ts';
import { pauseBuild } from './worker.ts';

export const pause = (p: Parts): Promise<void> => pauseBuild(p, 'Paused.');

export async function resume(p: Parts): Promise<void> {
  p.memory.fronts = {}; // the caches are cold: one worker goes first
  p.memory.outage = null;
  await p.d.state.saveBuild({ status: 'running', paused_because: null });
  p.d.state.emit('build.changed', { status: 'running' });
}

/** Streams are aborted; tasks go back with their copy and lease; a running change is thrown away. */
export async function stop(p: Parts): Promise<void> {
  const { d, flights } = p;
  await d.state.saveBuild({ status: 'stopping', paused_because: 'Stopped.' });
  await flights.stopAll();
  for (const c of d.state.changes()) if (!['queued', 'done', 'held', 'cancelled'].includes(c.status)) await d.changes.cancel(c.id);
  await d.trials.closeAll();
}
