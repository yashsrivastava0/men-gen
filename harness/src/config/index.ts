/** Reads config/*.yaml and .env, and refuses a wrong value before any work starts (design 6.11). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { z } from 'zod';
import type { HarnessConfig, Level, ModelRecord, Settings } from '../contracts/index.ts';
import { HARNESS_ROOT, HarnessError, messageOf } from '../core/index.ts';
import { readEnv, type Env } from './env-file.ts';
import { modelSchema, settingsSchema } from './schema.ts';

export { parseEnv, type Env } from './env-file.ts';

export interface ConfigInput { settingsFile?: string; modelsFile?: string; envFile?: string; env?: Env }
export type KeyName = keyof HarnessConfig['keys'];
const KEY_NAMES: Record<KeyName, string[]> = {
  anthropic: ['ANTHROPIC_API_KEY'], openai: ['OPENAI_API_KEY'], google: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], pexels: ['PEXELS_API_KEY'],
};
const LEVELS: Level[] = ['low', 'medium', 'high', 'xhigh', 'max'];
const ENV_FILE = join(HARNESS_ROOT, '.env');

export function loadConfig(input: ConfigInput = {}): HarnessConfig {
  const settingsFile = input.settingsFile ?? join(HARNESS_ROOT, 'config/settings.yaml');
  const modelsFile = input.modelsFile ?? join(HARNESS_ROOT, 'config/models.yaml');
  const settings = checked(settingsFile, settingsSchema, readYaml(settingsFile));
  const models: Record<string, ModelRecord> = {};
  for (const [id, raw] of Object.entries(readYaml(modelsFile))) models[id] = { id, ...checked(modelsFile, modelSchema, raw, id) };
  const resolved = resolveJobs(settings, models);
  const problems = [...resolved.problems, ...together(settings)];
  if (problems.length > 0) throw refused(settingsFile, problems);

  const env = readEnv(input.envFile ?? ENV_FILE, input.env ?? process.env);
  const isSet = (key: KeyName): boolean => KEY_NAMES[key].some((name) => Boolean(env[name]));
  return {
    settings: resolved.settings, models,
    live: env['LLM_MODE'] === 'live', // the one switch for paid calls (repository rule 13)
    keys: { anthropic: isSet('anthropic'), openai: isSet('openai'), google: isSet('google'), pexels: isSet('pexels') },
  };
}

/** The key values, for src/models and the picture search only. Never store, print or pass them to a child process. */
export function loadKeys(input: Pick<ConfigInput, 'envFile' | 'env'> = {}): Partial<Record<KeyName, string>> {
  const env = readEnv(input.envFile ?? ENV_FILE, input.env ?? process.env);
  const found: Partial<Record<KeyName, string>> = {};
  for (const [key, names] of Object.entries(KEY_NAMES) as [KeyName, string[]][]) {
    const value = names.map((n) => env[n]).find(Boolean);
    if (value) found[key] = value;
  }
  return found;
}

function readYaml(file: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = parse(readFileSync(file, 'utf8'), { merge: true });
  } catch (error) {
    throw refused(file, [messageOf(error)]);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw refused(file, ['the file holds no settings']);
  return value as Record<string, unknown>;
}

function refused(file: string, problems: string[]): HarnessError {
  return new HarnessError('config', `${file} cannot be used:\n${problems.map((p) => `- ${p}`).join('\n')}`, { file, problems });
}

function checked<T>(file: string, schema: z.ZodType<T>, value: unknown, inside = ''): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const problems = result.error.issues.flatMap((issue) => {
    const path = [inside, ...issue.path.map(String)].filter(Boolean);
    if (issue.code !== 'unrecognized_keys') return [`${path.join('.')}: ${issue.message}`];
    return issue.keys.map((key) => {
      const near = nearest(key, namesAt(schema, issue.path));
      return `${[...path, key].join('.')}: there is no such setting.${near ? ` Did you mean "${near}"?` : ''}`;
    });
  });
  throw refused(file, problems);
}

/** The names the schema knows at one place. */
function namesAt(schema: unknown, path: PropertyKey[]): string[] {
  let at = schema as { shape?: Record<string, unknown>; unwrap?: () => unknown } | undefined;
  for (const step of path) {
    at = at?.shape?.[String(step)] as typeof at;
    while (at && !at.shape && at.unwrap) at = at.unwrap() as typeof at;
  }
  return Object.keys(at?.shape ?? {});
}

function nearest(name: string, known: string[]): string | null {
  const best = known.map((k) => ({ k, far: distance(name, k) })).sort((a, b) => a.far - b.far)[0];
  return best && best.far <= Math.max(2, Math.floor(name.length / 2)) ? best.k : null;
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length]!;
}

/** Tier names become model IDs, and every job must fit the models it names. */
function resolveJobs(settings: Settings, models: Record<string, ModelRecord>): { settings: Settings; problems: string[] } {
  const problems: string[] = [];
  const jobs = structuredClone(settings.jobs);
  for (const [name, job] of Object.entries(jobs)) {
    for (const use of ['model', 'backup'] as const) {
      const id = settings.tiers[job[use]] ?? job[use];
      job[use] = id;
      const record = models[id];
      const at = `jobs.${name}.${use}`;
      if (!record) {
        const near = nearest(id, [...Object.keys(settings.tiers), ...Object.keys(models)]);
        problems.push(`${at}: "${id}" has no record in models.yaml.${near ? ` Did you mean "${near}"?` : ''}`);
        continue;
      }
      if (!record.levels.includes(job.level)) problems.push(`${at}: ${id} has no level "${job.level}"; it has ${record.levels.join(', ')}`);
      if (record.level_floor && LEVELS.indexOf(job.level) < LEVELS.indexOf(record.level_floor)) problems.push(`${at}: ${id} needs at least level "${record.level_floor}"`);
      if (job.output > record.max_output) problems.push(`${at}: output ${job.output} is more than ${id} can write (${record.max_output})`);
      if (job.pictures === 'required' && !record.pictures.input) problems.push(`${at}: the job needs pictures and ${id} cannot see them`);
      if ((job.soft_cap ?? 0) > record.window) problems.push(`${at}: soft_cap ${job.soft_cap} is larger than the window of ${id} (${record.window})`);
    }
  }
  return { settings: { ...settings, jobs }, problems };
}

/** Rules between two settings. */
function together(s: Settings): string[] {
  const longest = Math.max(s.stream.first_event_s, s.stream.silence_s, s.stream.silence_s_high_effort);
  const problems: string[] = [];
  if (s.task.stall_s <= longest) problems.push(`task.stall_s: ${s.task.stall_s} must be above the longest silence limit (${longest})`);
  if (s.budget.phase > s.budget.build) problems.push('budget.phase: it is larger than budget.build');
  if (s.retry.first_wait_s > s.retry.max_wait_s) problems.push('retry.first_wait_s: it is larger than retry.max_wait_s');
  return problems;
}
