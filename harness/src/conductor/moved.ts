/** A build begun with another builder or another book is not simply continued (design 4.14). Its published app stays. */
import type { BuildRecord } from '../contracts/index.ts';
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

/** What was blocked for this goes on, in new conversations over its files. */
async function comeBack(p: Parts): Promise<void> {
  for (const t of p.d.state.tasks()) {
    if (t.status !== 'blocked' || t.brief.blocked_by !== 'versions') continue;
    const { blocked_by: _b, why: _w, replay: _r, handover: _h, ...brief } = t.brief;
    await p.tasks.patch(t.id, { status: 'pending', step: 'waiting', brief });
  }
}

/** The operator's yes: the build is now one of today's builder. False when nothing had changed. */
export async function moveOver(p: Parts): Promise<boolean> {
  const { d } = p;
  const build = d.state.build();
  const now = p.memory.moved ? await d.builtWith?.(build.book_dir) : undefined;
  if (!now) return false;
  await d.state.saveBuild({ versions: now.versions, ...(now.bookHash ? { book_hash: now.bookHash } : {}), ...(build.status === 'finished' ? {} : { status: 'running' as const, paused_because: null }) });
  await comeBack(p);
  p.memory.moved = null;
  return true;
}
