/** Which model each job gets: the first of its tier whose vendor has a key, so one vendor's key is enough (design 6.11). */
import type { JobSettings, Level, ModelRecord, Settings } from '../contracts/index.ts';
import { nearest } from './nearest.ts';
import type { FileSettings } from './schema.ts';

const LEVELS: Level[] = ['low', 'medium', 'high', 'xhigh', 'max'];

/**
 * Tier names become model IDs, and every job must fit every model it could get, not only the one picked here.
 * `choices` is all of those. With `model` in the settings there is one choice for every job, and no backup.
 */
export function chooseModels(file: FileSettings, models: Record<string, ModelRecord>, hasKey: (vendor: string) => boolean): { settings: Settings; problems: string[]; choices: string[] } {
  if (file.model && !models[file.model]) return { settings: { ...file, tiers: {} }, problems: [`model: ${noRecord(file.model, models)}`], choices: [] };
  const keyed = (id: string): boolean => hasKey(models[id]?.vendor ?? '');
  // With no key for any model (practice mode, a new checkout) the first choices stand.
  const usable = Object.keys(models).some(keyed) ? keyed : () => true;
  const listOf = (named: string): string[] => (file.model ? [file.model] : file.tiers[named] ?? [named]);
  const first = (ids: string[]): string => ids.find(usable) ?? ids[0]!;

  const problems: string[] = [];
  const choices = new Set<string>();
  const jobs = structuredClone(file.jobs);
  for (const [name, job] of Object.entries(jobs)) {
    for (const use of file.model ? ['model'] as const : ['model', 'backup'] as const) {
      for (const id of listOf(job[use])) {
        choices.add(id);
        const at = `jobs.${name}.${use}`;
        const record = models[id];
        if (record) {
          problems.push(...misfits(job, record).map((why) => `${at}: ${why}`));
          continue;
        }
        const near = nearest(id, [...Object.keys(file.tiers), ...Object.keys(models)]);
        problems.push(`${at}: "${id}" has no record in models.yaml.${near ? ` Did you mean "${near}"?` : ''}`);
      }
    }
    const main = first(listOf(job.model));
    // its own model is no backup; where nothing else has a key, the backup stays the model itself and is never used.
    // A cheap job tries another cheap model first: the backup tier costs many times as much (C6).
    const others = job.model === 'cheap' ? [...listOf(job.model), ...listOf(job.backup)] : listOf(job.backup);
    job.backup = others.find((id) => id !== main && usable(id)) ?? main;
    job.model = main;
  }
  const tiers = Object.fromEntries(Object.entries(file.tiers).map(([tier, ids]) => [tier, first(ids)]));
  return { settings: { ...file, tiers, jobs }, problems, choices: [...choices] };
}

/** What to say of a model nobody has described: the closest known one, all of them, and how to add it. */
export function noRecord(id: string, models: Record<string, ModelRecord>): string {
  const near = nearest(id, Object.keys(models));
  return `"${id}" has no record in config/models.yaml.${near ? ` Did you mean "${near}"?` : ''} There are: ${Object.keys(models).join(', ')}. For another one, add its record (vendor, window, price) there first.`;
}

function misfits(job: JobSettings, record: ModelRecord): string[] {
  const { id } = record;
  const why: string[] = [];
  if (!record.levels.includes(job.level)) why.push(`${id} has no level "${job.level}"; it has ${record.levels.join(', ')}`);
  if (record.level_floor && LEVELS.indexOf(job.level) < LEVELS.indexOf(record.level_floor)) why.push(`${id} needs at least level "${record.level_floor}"`);
  if (job.output > record.max_output) why.push(`output ${job.output} is more than ${id} can write (${record.max_output})`);
  if (job.pictures === 'required' && !record.pictures.input) why.push(`the job needs pictures and ${id} cannot see them`);
  if ((job.soft_cap ?? 0) > record.window) why.push(`soft_cap ${job.soft_cap} is larger than the window of ${id} (${record.window})`);
  return why;
}
