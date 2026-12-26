/** Job -> tier -> model -> capability record, with the level floor, the output cap and the soft cap (design 6.11). */
import type { HarnessConfig, JobName, Level, ResolvedModel } from '../contracts/index.ts';
import { HarnessError } from '../core/index.ts';

const ORDER: Level[] = ['low', 'medium', 'high', 'xhigh', 'max'];

export function resolveModel(config: HarnessConfig, job: JobName, backup = false): ResolvedModel {
  const row = config.settings.jobs[job];
  if (!row) throw new HarnessError('config', `config/settings.yaml has no job ${job}.`);
  const named = backup ? row.backup : row.model;
  const id = config.settings.tiers[named] ?? named;
  const record = config.models[id];
  if (!record) throw new HarnessError('config', `Job ${job} names the model ${id}, but config/models.yaml has no record of it. Add the record or change the tier.`);
  const wanted = Math.max(ORDER.indexOf(row.level), record.level_floor ? ORDER.indexOf(record.level_floor) : 0);
  const known = record.levels.map((l) => ORDER.indexOf(l)).sort((a, b) => a - b);
  const level = ORDER[known.find((l) => l >= wanted) ?? known.at(-1) ?? wanted] ?? 'medium';
  return { record, level, output: Math.min(row.output, record.max_output), softCap: row.soft_cap ?? null, pictures: row.pictures, job, isBackup: backup };
}
