/**
 * M3, the memory half: how much memory can be had now (design 2.4). Linux says it in /proc/meminfo, macOS in vm_stat.
 * Node's own os.freemem() leaves out what macOS frees on demand, so it would call a healthy Mac full.
 */
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import type { IntakeItem } from '../../contracts/index.ts';
import { item, notRun } from './item.ts';

/** The design gives no number yet ("to be measured"): below this the build goes on with a warning, it is not blocked. */
const LOW_GB = 2;

export function fromMeminfo(text: string): number | null {
  const kb = /^MemAvailable:\s+(\d+) kB/m.exec(text)?.[1];
  return kb ? (Number(kb) * 1024) / 1e9 : null;
}

export function fromVmStat(text: string): number | null {
  const page = Number(/page size of (\d+) bytes/.exec(text)?.[1]);
  const pages = ['free', 'inactive', 'speculative'].map((kind) => Number(new RegExp(`^Pages ${kind}:\\s+(\\d+)\\.`, 'm').exec(text)?.[1]));
  return page > 0 && pages.every(Number.isFinite) ? (pages.reduce((sum, n) => sum + n, 0) * page) / 1e9 : null;
}

export async function availableMemoryGb(): Promise<number | null> {
  if (process.platform === 'linux') return fromMeminfo(await readFile('/proc/meminfo', 'utf8').catch(() => ''));
  if (process.platform !== 'darwin') return null;
  return fromVmStat(await new Promise<string>((done) => execFile('/usr/bin/vm_stat', { timeout: 10_000 }, (error, out) => done(error ? '' : out))));
}

export function checkMemory(gb: number | null): IntakeItem {
  if (gb === null) return notRun('M3', 'warn', 'Free memory could not be measured on this computer (Linux and macOS are read).');
  return item('M3', 'warn', gb >= LOW_GB ? [] : [`${gb.toFixed(1)} GB can be had`], `Less than ${LOW_GB} GB of memory is free. The build will be slow and may fail.`,
    'Close other programs, or lower workers.max and trials.max in config/settings.yaml.', `${gb.toFixed(1)} GB of memory can be had.`);
}
