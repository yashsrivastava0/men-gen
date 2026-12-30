/** `models`: which model each job uses, its price, and whether a key is there. Never a key's value. */
import type { HarnessConfig } from '../../contracts/index.ts';
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { EXIT } from '../exit.ts';

const perMillion = (micro: number) => (micro / 1_000_000).toFixed(2);

export function modelLines(config: HarnessConfig): string[] {
  const { tiers, jobs } = config.settings;
  const real = (name: string) => tiers[name] ?? name;
  const rows = Object.entries(jobs).map(([job, s]) => [job, real(s.model), s.level, real(s.backup)]);
  const used = [...new Set(rows.flatMap((r) => [r[1]!, r[3]!]))].sort();
  const table = (head: string[], body: string[][]) => {
    const widths = head.map((h, i) => Math.max(h.length, ...body.map((r) => r[i]!.length)));
    return [head, ...body].map((r) => r.map((cell, i) => cell.padEnd(widths[i]!)).join('  ').trimEnd());
  };
  return [
    ...table(['Job', 'Model', 'Level', 'Backup'], rows as string[][]),
    '',
    ...table(['Model', 'Vendor', 'In', 'Out', 'Cache read', 'Key'], used.map((id) => {
      const m = config.models[id];
      if (!m) return [id, '?', '?', '?', '?', 'no record in models.yaml'];
      const key = (config.keys as Record<string, boolean>)[m.vendor];
      return [id, m.vendor, perMillion(m.price.input), perMillion(m.price.output), perMillion(m.price.read), key ? 'yes' : 'no'];
    })),
    'Prices: USD for one million tokens.',
  ];
}

export async function models(ctx: CliContext): Promise<number> {
  const config = await ctx.loadConfig(ctx.env);
  ctx.out(modeLine(config));
  for (const line of modelLines(config)) ctx.out(line);
  return EXIT.ok;
}
