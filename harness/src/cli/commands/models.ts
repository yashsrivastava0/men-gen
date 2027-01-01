/** `models`: which model each job uses and its backup, the prices and their source, which vendors have a key. Never a key's value. */
import type { HarnessConfig } from '../../contracts/index.ts';
import type * as Models from '../../models/index.ts';
import type { CliContext } from '../context.ts';
import { modeLine, money } from '../context.ts';
import { EXIT } from '../exit.ts';
import { loadPart } from '../load.ts';

export type VendorFacts = Pick<typeof Models, 'keyNamesOf' | 'listedPrice' | 'noKeyHelp' | 'vendorNames'>;

const perMillion = (micro: number) => (micro / 1_000_000).toFixed(micro % 10_000 ? 3 : 2);

function table(head: string[], body: string[][]): string[] {
  const widths = head.map((h, i) => Math.max(h.length, ...body.map((r) => r[i]!.length)));
  return [head, ...body].map((r) => r.map((cell, i) => cell.padEnd(widths[i]!)).join('  ').trimEnd());
}

export function modelLines(config: HarnessConfig, facts: VendorFacts): string[] {
  const jobs = Object.entries(config.settings.jobs);
  const used = [...new Set(jobs.flatMap(([, s]) => [s.model, s.backup]))].sort();
  const has = (vendor: string): boolean => (config.keys as Record<string, boolean>)[vendor] === true;
  const set = Object.values(config.models);
  const keys = facts.vendorNames().map((vendor) => {
    const note = set.some((m) => m.vendor === vendor) ? '' : ', no model set up';
    return `${vendor} ${has(vendor) ? 'yes' : 'no'} (${facts.keyNamesOf(vendor).join(' or ')}${note})`;
  });
  return [
    `AI keys: ${keys.join('; ')}`,
    `Picture key (PEXELS_API_KEY, optional): ${config.keys.pexels ? 'yes' : 'no'}`,
    ...(used.some((id) => has(config.models[id]!.vendor)) ? [] : [`No key for any model below${set.some((m) => has(m.vendor)) || config.settings.model ? '' : ', so the first choices are shown'}. ${facts.noKeyHelp(config.models, config.choices)}`]),
    '',
    ...table(['Job', 'Model', 'Level', 'Backup'], jobs.map(([job, s]) => [job, s.model, s.level, s.backup === s.model ? 'none' : s.backup])),
    '',
    ...table(['Model', 'Vendor', 'In', 'Out', 'Cache read', 'Key', 'Library price'], used.map((id) => {
      const m = config.models[id]!; // loadConfig refuses a job without a record
      return [id, m.vendor, perMillion(m.price.input), perMillion(m.price.output), perMillion(m.price.read), has(m.vendor) ? 'yes' : 'no', facts.listedPrice(m)];
    })),
    `Prices: USD for one million tokens, from config/models.yaml. The money limit (${money(config.settings.budget.build)} a build) uses them.`,
    '"Library price": whether the installed model library lists the same price.',
  ];
}

export async function models(ctx: CliContext): Promise<number> {
  const config = await ctx.loadConfig(ctx.env);
  const facts = await loadPart('models', () => import('../../models/index.ts'));
  ctx.out(modeLine(config));
  for (const line of modelLines(config, facts)) ctx.out(line);
  return EXIT.ok;
}
