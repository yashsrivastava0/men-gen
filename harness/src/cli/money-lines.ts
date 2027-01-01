/** Before a live build spends: what it will likely cost and what is left of the totals over all builds (O3). */
import type { HarnessConfig } from '../contracts/index.ts';
import { money } from './context.ts';
import { loadPart } from './load.ts';

export async function moneyLines(config: HarnessConfig, likely: number | null): Promise<string[]> {
  if (!config.live || !config.spend_file) return [];
  const limits = config.settings.budget.vendor_total ?? {};
  const vendors = [...new Set(Object.values(config.settings.jobs).map((job) => config.models[job.model]?.vendor ?? ''))].filter((v) => limits[v] !== undefined);
  if (!vendors.length) return [];
  const { VendorTotals, totalSetting } = await loadPart('models', () => import('../models/index.ts'));
  const totals = new VendorTotals(config.spend_file, limits);
  return vendors.flatMap((vendor) => {
    const left = Math.max(0, limits[vendor]! - totals.spent(vendor));
    const say = `Money left for ${vendor} over all builds: ${money(left)} of ${money(limits[vendor]!)} (counted in ${config.spend_file}).`;
    return likely !== null && likely > left
      ? [say, `  This build will likely cost more than that and would pause on the way. To raise it: ${totalSetting(config, vendor)}.`]
      : [say];
  });
}
