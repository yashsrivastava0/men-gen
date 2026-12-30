/** After a restart: finish or undo the publication the process died in, before anything else (design 4.14's table). */
import type { Preview } from './preview.ts';
import { finish, rollBack } from './publication.ts';
import { publications } from './steps/verify-live.ts';
import type { GateDeps } from './types.ts';

/** Returns the tasks still waiting to be published; the gate queues them again. */
export async function recoverPublication(d: GateDeps, preview: Preview): Promise<string[]> {
  const last = publications(d.state).at(-1);
  if (last) {
    // live moved but nothing was written, or live was half moved: only the record counts
    if (last.state !== 'rolled_back' && (await d.workspace.head(d.paths.live)) !== last.commit) await d.workspace.restoreLive(last.commit);
    if (last.state === 'rolled_back') {
      if (!last.why?.startsWith('undid ')) await rollBack(d, preview, last, last.why ?? 'the new version did not start');
      else await d.workspace.restoreLive(last.commit);
    } else if (last.state !== 'recorded') await finish(d, preview, last);
    else await d.workspace.restoreLive(last.commit);
  }
  await d.workspace.resetStaging(await d.workspace.head(d.paths.live));
  return d.state.tasks().filter((t) => t.status === 'publishing').map((t) => t.id);
}
