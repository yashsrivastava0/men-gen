/**
 * The two addresses of an app: the harness's page and the preview. A port another program uses blocks nothing: the next free
 * one is taken and kept for this app, so a link that was saved goes on working.
 */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { HarnessConfig } from '../contracts/index.ts';
import { firstFreePort, HarnessError, PORTS_TRIED, readJson, writeAtomic } from '../core/index.ts';
import type { CliContext, Harness } from './context.ts';

interface Ports { page: number; preview: number; pid: number }
const fileOf = (root: string): string => join(root, 'state', 'ports.json');

/** Ports of other apps being built now: a preview that has not started yet holds its port for nobody to see. */
async function held(buildsDir: string, app: string): Promise<Set<number>> {
  const out = new Set<number>();
  for (const name of await readdir(buildsDir).catch(() => [] as string[])) {
    if (name === app) continue;
    const other = await readJson<Ports>(fileOf(join(buildsDir, name))).catch(() => null);
    if (!other) continue;
    try {
      process.kill(other.pid, 0); // asks only whether it lives
      out.add(other.page).add(other.preview);
    } catch { /* it ended */ }
  }
  return out;
}

/** `port`: what `--port` says: the page there, the preview one after it. Gives the page's port and puts the preview's into the settings. */
export async function usePorts(ctx: Pick<CliContext, 'out' | 'buildsDir'>, harness: Pick<Harness, 'paths'> & { config: HarnessConfig }, port: number | null): Promise<number> {
  const { preview } = harness.config.settings;
  if (preview.port === 0 && port === null) return 0; // the system chooses
  const saved = port === null ? await readJson<Ports>(fileOf(harness.paths.root)).catch(() => null) : null;
  const own = { page: port ?? preview.port - 1, preview: port === null ? preview.port : port + 1 };
  const taken = await held(ctx.buildsDir, harness.paths.root.split('/').at(-1)!);
  const pick = async (name: 'page' | 'preview'): Promise<number> => {
    const kept = saved?.[name];
    const found = (kept && !taken.has(kept) && await firstFreePort(kept, { most: 0 })) || await firstFreePort(own[name], { not: taken });
    if (!found) throw new HarnessError('port', `Ports ${own[name]} to ${own[name] + PORTS_TRIED} are all in use. Close a program that uses one, or choose another place: --port <number>.`);
    taken.add(found);
    return found;
  };
  const now: Ports = { preview: await pick('preview'), page: await pick('page'), pid: process.pid };
  const before = saved ?? own;
  if (now.preview !== before.preview) ctx.out(`Port ${before.preview} is in use by another program: this app's preview uses ${now.preview}.`);
  if (now.page !== before.page) ctx.out(`Port ${before.page} is in use by another program: this page uses ${now.page}.`);
  await writeAtomic(fileOf(harness.paths.root), `${JSON.stringify(now)}\n`);
  preview.port = now.preview;
  return now.page;
}
