/**
 * What every build together has spent with each vendor, in one file that no build owns. The limits come from
 * `budget.vendor_total`. This is a money limit and has no say in whether a run is live: it only refuses a call that would cost too much.
 */
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { HarnessConfig } from '../contracts/index.ts';
import { HARNESS_ROOT } from '../core/index.ts';

/** The line of the settings that holds a vendor's total, for the person who raises it (O3). */
export function totalSetting(config: Pick<HarnessConfig, 'settings' | 'settings_overlay'>, vendor: string): string {
  const now = config.settings.budget.vendor_total?.[vendor];
  const name = `budget.vendor_total.${vendor}`;
  const value = now === undefined ? '' : ` (now ${now}, in millionths of a dollar: USD ${(now / 1_000_000).toFixed(2)})`;
  for (const file of [config.settings_overlay, join(HARNESS_ROOT, 'config/settings.yaml')]) {
    if (!file) continue;
    const at = readFileSync(file, 'utf8').split('\n').findIndex((line) => /^[^#]*\bvendor_total\s*:/.test(line));
    if (at >= 0) return `${name} in ${relative(HARNESS_ROOT, file)}, line ${at + 1}${value}`;
  }
  return `${name} in config/settings.yaml${value}`;
}

export interface Spent { ts: string; build: string; vendor: string; model: string; cost_micro_usd: number }

/** Real calls are written down with their build, practice calls are not: so a build that stands there was made by real models. */
export function builtByRealModels(file: string, build: string): boolean {
  return build.startsWith('bld_') && existsSync(file) && readFileSync(file, 'utf8').includes(`"build":"${build}"`);
}

export class VendorTotals {
  private readonly file: string;
  private readonly limits: Record<string, number>;
  private readonly held = new Map<string, number>();
  private readonly sums = new Map<string, number>();
  private read = 0; // bytes of the file already counted; another process may be adding to it
  private rest = '';

  constructor(file: string, limits: Record<string, number>) {
    this.file = file;
    this.limits = limits;
  }

  limit(vendor: string): number | null {
    return this.limits[vendor] ?? null;
  }

  /** what the file holds for this vendor, including what other processes wrote */
  spent(vendor: string): number {
    this.catchUp();
    return this.sums.get(vendor) ?? 0;
  }

  /** `amount` is the worst case of one call; what is already in flight here counts too */
  fits(vendor: string, amount: number): boolean {
    const limit = this.limit(vendor);
    return limit === null || this.spent(vendor) + (this.held.get(vendor) ?? 0) + amount <= limit;
  }

  /** nothing of this vendor is in flight here, so waiting cannot make room */
  settled(vendor: string): boolean {
    return (this.held.get(vendor) ?? 0) === 0;
  }

  hold(vendor: string, amount: number): () => void {
    this.held.set(vendor, (this.held.get(vendor) ?? 0) + amount);
    let open = true;
    return () => {
      if (open) this.held.set(vendor, (this.held.get(vendor) ?? 0) - amount);
      open = false;
    };
  }

  add(line: Spent): void {
    mkdirSync(dirname(this.file), { recursive: true });
    this.catchUp();
    appendFileSync(this.file, `${JSON.stringify({ ...line, cost_micro_usd: Math.ceil(line.cost_micro_usd) })}\n`);
    this.catchUp();
  }

  private catchUp(): void {
    let size: number;
    try {
      size = statSync(this.file).size;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error; // a total that cannot be read must stop the call, not wave it through
    }
    if (size === this.read) return;
    if (size < this.read) { // somebody replaced the file: count it again from the start
      this.read = 0;
      this.rest = '';
      this.sums.clear();
    }
    const buffer = Buffer.alloc(size - this.read);
    const handle = openSync(this.file, 'r');
    try {
      this.read += readSync(handle, buffer, 0, buffer.length, this.read);
    } finally {
      closeSync(handle);
    }
    const lines = (this.rest + buffer.toString('utf8')).split('\n');
    this.rest = lines.pop() ?? ''; // a line that is still being written
    for (const line of lines) {
      if (!line.trim()) continue;
      const row = JSON.parse(line) as Spent;
      this.sums.set(row.vendor, (this.sums.get(row.vendor) ?? 0) + row.cost_micro_usd);
    }
  }
}
