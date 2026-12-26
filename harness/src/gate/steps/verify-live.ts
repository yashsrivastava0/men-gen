/** Step 1: live is exactly what the last finished publication left (design 4.12 step 1, 4.17 row 24). */
import { newId } from '../../core/index.ts';
import type { PublicationRecord } from '../../contracts/index.ts';
import type { GateDeps } from '../types.ts';

/** The last line of each publication, in the order they began. */
export function publications(state: GateDeps['state']): PublicationRecord[] {
  const last = new Map<string, PublicationRecord>();
  for (const p of state.publications()) last.set(p.id, p);
  return [...last.values()];
}

export function recordedCommit(state: GateDeps['state']): string | null {
  return publications(state).findLast((p) => p.state === 'recorded' || p.state === 'rolled_back')?.commit ?? null;
}

/** Returns live's commit, or says who changed it. The first call writes down what code made before any task. */
export async function verifyLive(d: GateDeps): Promise<{ ok: true; commit: string } | { ok: false; why: string }> {
  const head = await d.workspace.head(d.paths.live);
  const recorded = recordedCommit(d.state);
  if (recorded === null) {
    await d.state.addPublication({
      id: newId('pub'), state: 'recorded', tasks: [], commit: head, previous_commit: head, revision: null,
      app_version: null, at: d.clock.now().toISOString(), why: 'the app as code made it',
    });
  } else if (recorded !== head) {
    return { ok: false, why: `The published app is at ${head.slice(0, 8)}, but the last record says ${recorded.slice(0, 8)}. Something other than the gate changed it.` };
  }
  const status = await d.processes.run(
    ['git', '--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', 'status', '--porcelain'],
    { cwd: d.paths.live, timeoutMs: 60_000 },
  );
  if (status.code !== 0) return { ok: false, why: `git could not read the published app: ${status.stderr.slice(0, 200)}` };
  const dirty = status.stdout.split('\n').filter((l) => l.trim() && !/^\?\? "?(node_modules|\.out)/.test(l));
  if (dirty.length) return { ok: false, why: `Files of the published app were changed outside the gate: ${dirty.slice(0, 5).join(', ')}` };
  return { ok: true, commit: head };
}
