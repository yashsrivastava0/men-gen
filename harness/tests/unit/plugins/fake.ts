/** What the plug-in tests share: the fake server's command and a host around it that is closed after each test. */
import { join } from 'node:path';
import { afterEach } from 'vitest';
import { fence } from '../../../src/context/text.ts';
import type { PluginHost, PluginSettings, RoleName, TaskRecord, ToolResult } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { createPlugins, type PluginDeps } from '../../../src/plugins/index.ts';

export const FAKE = join(import.meta.dirname, 'fake-server.mjs');
export const fake = (change: Partial<PluginSettings> = {}, mode = ''): PluginSettings =>
  ({ command: [process.execPath, FAKE, ...(mode ? [mode] : [])], jobs: ['screen'], tools: ['echo'], timeout_s: 10, ...change });

const open: PluginHost[] = [];
afterEach(async () => { await Promise.all(open.splice(0).map((host) => host.close())); });

export async function started(plugins: Record<string, PluginSettings>, env: PluginDeps['env'] = { PATH: process.env['PATH'], HOME: process.env['HOME'] }) {
  const told: string[] = [];
  const host = createPlugins({ plugins, env, cwd: HARNESS_ROOT, fence, warn: (_plugin, say) => void told.push(say) });
  open.push(host);
  await host.start();
  const names = (role: RoleName = 'screen'): string[] => host.toolsFor(role).map((t) => t.name);
  const call = (name: string, input: Record<string, unknown> = {}, signal = new AbortController().signal): Promise<ToolResult> =>
    host.toolsFor('screen').find((t) => t.name === name)!.run(input, { signal, task: {} as TaskRecord });
  return { host, told, names, call };
}

export const running = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
