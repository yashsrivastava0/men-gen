/** A build begun with another builder or another book is not simply continued (design 4.14). Its published app stays. */
import type { BuildRecord } from '../contracts/index.ts';
import { messageOf } from '../core/index.ts';
import { FINAL } from './decide/view.ts';
import { lastRecorded, type Parts } from './parts.ts';
import { end } from './worker.ts';

const BUILDER = 'The builder was updated. This build cannot simply continue.';
const BOOK = 'The book of this build changed since it began. This build cannot simply continue.';
const HOW = 'Your published app stays as it is. To go on with the builder of today: resume with --move-over.';

/** A patch of Node is no other builder; a new major version is. */
const sameBuilder = (a: BuildRecord['versions'], b: BuildRecord['versions']): boolean =>
  a.harness === b.harness && a.runtime === b.runtime && a.template === b.template && a.node.split('.')[0] === b.node.split('.')[0];

/** After recovery, before anything may start: open work is blocked and the build pauses, or work blocked before comes back. */
export async function checkBuilder(p: Parts): Promise<void> {
  const { d } = p;
  const build = d.state.build();
  const now = await d.builtWith?.(build.book_dir);
  if (!now) return;
  // while nothing is built, whoever runs it now is the builder of this build
  if ((build.phase === '0' || build.phase === '1') && !lastRecorded(d)) return void (await d.state.saveBuild({ versions: now.versions }));
  const why = [
    ...(sameBuilder(build.versions, now.versions) ? [] : [BUILDER]),
    ...(build.book_hash && now.bookHash && now.bookHash !== build.book_hash ? [BOOK] : []),
  ].join(' ');
  if (!why) return comeBack(p);
  p.memory.moved = `${why} ${HOW}`;
  for (const t of d.state.tasks()) {
    if (!FINAL.has(t.status) && t.status !== 'blocked' && !t.brief.by_code) await end(p, t.id, 'blocked', why, 'versions');
  }
  if (build.status === 'finished') return;
  await d.state.saveBuild({ status: 'paused', paused_because: p.memory.moved });
  d.state.emit('build.changed', { status: 'paused', because: p.memory.moved });
}

/** What was blocked for this goes on, in new conversations over its files: tools and rules may be others now. `work` tells them how it stands. */
async function comeBack(p: Parts): Promise<void> {
  for (const t of p.d.state.tasks()) {
    if (t.status !== 'blocked' || t.brief.blocked_by !== 'versions') continue;
    const { blocked_by: _b, why: _w, replay: _r, handover: _h, ...brief } = t.brief;
    await p.tasks.patch(t.id, { status: 'pending', step: 'waiting', brief });
  }
}

/** The operator's yes: the newer template's files go in, then the build is one of today's builder. */
export async function moveOver(p: Parts): Promise<{ ok: boolean; say: string }> {
  const { d } = p;
  const build = d.state.build();
  const now = await d.builtWith?.(build.book_dir);
  if (!now) return { ok: false, say: 'Nothing has changed since this build began.' };
  const moved: { ok: boolean; say: string; nothing?: boolean } = await d.gate.moveTemplate().catch((error: unknown) => ({ ok: false, say: messageOf(error) }));
  // the versions name only what stops a build from going on. A repaired file of the template stops nothing, and is taken when asked for
  if (!p.memory.moved) {
    if (moved.nothing) return { ok: false, say: 'Nothing has changed since this build began.' };
    return moved.ok ? { ok: true, say: 'The build goes on with the builder of today.' }
      : { ok: false, say: `I did not move this build over. ${moved.say} It goes on with the files it has.` };
  }
  if (!moved.ok) {
    const say = `I did not move this build over. ${moved.say} Your published app stays as it is.`;
    p.memory.moved = say;
    if (build.status !== 'finished') {
      await d.state.saveBuild({ status: 'paused', paused_because: say });
      d.state.emit('build.changed', { status: 'paused', because: say });
    }
    return { ok: false, say };
  }
  await d.state.saveBuild({ versions: now.versions, ...(now.bookHash ? { book_hash: now.bookHash } : {}), ...(build.status === 'finished' ? {} : { status: 'running' as const, paused_because: null }) });
  await comeBack(p);
  p.memory.moved = null;
  return { ok: true, say: 'The build goes on with the builder of today.' };
}
