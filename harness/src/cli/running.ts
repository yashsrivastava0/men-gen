/** Finds a harness that already runs for this app, and talks to it through its own page. */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { readJson, writeAtomic } from '../core/index.ts';
import type { BuildPaths, UserAction } from '../contracts/index.ts';

interface PageRecord { url: string; pid: number }
const fileOf = (root: string) => join(root, 'state', 'page.json');

export async function notePage(paths: BuildPaths, url: string): Promise<() => Promise<void>> {
  await writeAtomic(fileOf(paths.root), `${JSON.stringify({ url, pid: process.pid })}\n`);
  return () => rm(fileOf(paths.root), { force: true });
}

export interface RunningPage { url: string; act(action: UserAction): Promise<{ ok: boolean; say: string }>; get<T>(path: string): Promise<T> }

/** Was the running harness started with Studio? */
export async function servesStudio(url: string): Promise<boolean> {
  return fetch(`${url}/studio`, { signal: AbortSignal.timeout(3000) }).then((answer) => answer.ok, () => false);
}

/** null: nothing runs for this app. */
export async function findRunning(buildsDir: string, app: string): Promise<RunningPage | null> {
  const record = await readJson<PageRecord>(fileOf(join(buildsDir, app))).catch(() => null);
  if (!record || !/^http:\/\/127\.0\.0\.1:\d+$/.test(record.url)) return null;
  try {
    process.kill(record.pid, 0); // asks only whether it lives
    const page = await fetch(`${record.url}/`, { signal: AbortSignal.timeout(3000) });
    const token = /<meta name="harness-token" content="([\w-]+)"/.exec(await page.text())?.[1];
    if (!token) return null;
    return {
      url: record.url,
      async act(action) {
        const answer = await fetch(`${record.url}/api/act`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: record.url, 'x-harness-token': token },
          body: JSON.stringify({ action }),
        });
        return await answer.json() as { ok: boolean; say: string };
      },
      get: async <T>(path: string) => await (await fetch(record.url + path)).json() as T,
    };
  } catch {
    return null; // the process is gone, or another program has its number
  }
}
