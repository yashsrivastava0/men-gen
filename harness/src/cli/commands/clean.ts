/** `clean <app>`: lists first, then removes only work folders, trials, old pictures and old builds (design 8.7). */
import { readdir, realpath, rm, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import type { TaskRecord } from '../../contracts/index.ts';
import { FINAL_STATUSES } from '../../contracts/index.ts';
import { buildPaths, exists, listFiles, readJson } from '../../core/index.ts';
import type { CliContext } from '../context.ts';
import { EXIT } from '../exit.ts';
import { findRunning } from '../running.ts';
import { mustExist } from '../with-app.ts';

const SHOTS_KEPT = 2; // of each screen
const BUILDS_KEPT = 2;

async function newestFirst(dir: string): Promise<string[]> {
  const names = await readdir(dir).catch(() => []);
  const rows = await Promise.all(names.map(async (name) => ({ path: join(dir, name), at: (await stat(join(dir, name))).mtimeMs })));
  return rows.sort((a, b) => b.at - a.at).map((row) => row.path);
}

/** Copies of open tasks hold unpublished work, so they stay. */
export async function cleanList(root: string): Promise<{ remove: string[]; kept: string[] }> {
  const paths = buildPaths(join(root, '..'), root.split('/').at(-1)!);
  const kept: string[] = [];
  const inUse = new Set<string>();
  for (const file of await readdir(join(paths.state, 'tasks')).catch(() => [])) {
    if (!file.endsWith('.json')) continue;
    const task = await readJson<TaskRecord>(join(paths.state, 'tasks', file));
    if (task.copy && !FINAL_STATUSES.includes(task.status)) inUse.add(task.copy);
  }
  const remove: string[] = [];
  for (const path of await newestFirst(paths.work)) (inUse.has(path) ? kept : remove).push(path);
  remove.push(...await newestFirst(paths.trial), ...await newestFirst(join(paths.root, 'bundler')));
  for (const screen of await newestFirst(paths.shots)) remove.push(...(await newestFirst(screen)).slice(SHOTS_KEPT));
  // previews/<commit> are old builds; `preview` is a link to the one in use, which always stays
  const served = await realpath(paths.preview).catch(() => '');
  const old = await newestFirst(join(root, 'previews'));
  for (const path of old.slice(BUILDS_KEPT)) if ((await realpath(path)) !== served) remove.push(path);
  return { remove, kept };
}

async function sizeOf(path: string): Promise<number> {
  const info = await stat(path);
  if (!info.isDirectory()) return info.size;
  let sum = 0;
  for (const file of await listFiles(path, ['node_modules'])) sum += (await stat(join(path, file)).catch(() => ({ size: 0 }))).size;
  return sum;
}

export async function clean(ctx: CliContext, o: { app: string; yes: boolean }): Promise<number> {
  await mustExist(ctx, o.app);
  if (await findRunning(ctx.buildsDir, o.app)) {
    ctx.err('This app is being built right now. Pause it first, then clean.');
    return EXIT.waits;
  }
  const root = join(ctx.buildsDir, o.app);
  const { remove, kept } = await cleanList(root);
  for (const path of kept) ctx.out(`keep    ${relative(root, path)}  (unfinished work)`);
  let total = 0;
  for (const path of remove) {
    const bytes = await sizeOf(path);
    total += bytes;
    ctx.out(`remove  ${relative(root, path)}  ${(bytes / 1e6).toFixed(1)} MB`);
  }
  if (!remove.length) {
    ctx.out('Nothing to remove.');
    return EXIT.ok;
  }
  ctx.out(`${remove.length} item(s), ${(total / 1e6).toFixed(1)} MB. The app, its state and its data stay.`);
  const yes = o.yes || /^y(es)?$/i.test((await ctx.ask('Remove them? [y/N] ')) ?? '');
  if (!yes) {
    ctx.out('Nothing was removed. Use --yes to remove without the question.');
    return EXIT.ok;
  }
  for (const path of remove) if (await exists(path)) await rm(path, { recursive: true, force: true });
  ctx.out('Removed.');
  return EXIT.ok;
}
