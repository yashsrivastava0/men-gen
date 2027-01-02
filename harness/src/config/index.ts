/** Reads config/*.yaml and .env, and refuses a wrong value before any work starts (design 6.11). */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, stringify } from 'yaml';
import type { z } from 'zod';
import type { HarnessConfig, ModelRecord, Settings } from '../contracts/index.ts';
import { HARNESS_ROOT, HarnessError, messageOf } from '../core/index.ts';
import { chooseModels, noRecord } from './choose-models.ts';
import { envFiles, readEnv, spendFile, type Env } from './env-file.ts';
import { nearest } from './nearest.ts';
import { modelSchema, settingsSchema } from './schema.ts';

export { parseEnv, type Env } from './env-file.ts';

/**
 * `overlayFile` holds only what differs from the settings file: it is laid over it, key by key (lists are replaced).
 * `model` is one model for every job, whatever the files say.
 */
export interface ConfigInput { settingsFile?: string; overlayFile?: string; modelsFile?: string; envFile?: string; env?: Env; model?: string }
export type KeyName = keyof HarnessConfig['keys'];
const KEY_NAMES: Record<KeyName, string[]> = {
  anthropic: ['ANTHROPIC_API_KEY'], openai: ['OPENAI_API_KEY'], google: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], pexels: ['PEXELS_API_KEY'],
  openrouter: ['OPENROUTER_API_KEY'], groq: ['GROQ_API_KEY'], meta: ['META_API_KEY'],
};
const ENV_FILES = envFiles(HARNESS_ROOT);

export function loadConfig(input: ConfigInput = {}): HarnessConfig {
  const settingsFile = input.settingsFile ?? join(HARNESS_ROOT, 'config/settings.yaml');
  const modelsFile = input.modelsFile ?? join(HARNESS_ROOT, 'config/models.yaml');
  const base = readYaml(settingsFile);
  const file = input.overlayFile
    ? checked(input.overlayFile, settingsSchema, laidOver(base, readYaml(input.overlayFile)))
    : checked(settingsFile, settingsSchema, base);
  if (input.model) file.model = input.model;
  const models: Record<string, ModelRecord> = {};
  for (const [id, raw] of Object.entries(readYaml(modelsFile))) models[id] = { id, ...checked(modelsFile, modelSchema, raw, id) };
  if (input.model && !models[input.model]) throw new HarnessError('config', `The model ${noRecord(input.model, models)}`);
  const env = readEnv(input.envFile ?? ENV_FILES, input.env ?? process.env);
  const keys = Object.fromEntries(Object.entries(KEY_NAMES).map(([key, names]) => [key, names.some((name) => Boolean(env[name]))])) as Record<KeyName, boolean>;

  const chosen = chooseModels(file, models, (vendor) => (keys as Record<string, boolean>)[vendor] === true);
  const problems = [...chosen.problems, ...together(chosen.settings), ...unknownSkills(chosen.settings.skills)];
  if (problems.length > 0) throw refused(input.overlayFile ?? settingsFile, problems);
  return {
    settings: chosen.settings, models,
    live: env['LLM_MODE'] === 'live', // the one switch for paid calls (repository rule 13)
    keys,
    choices: chosen.choices,
    spend_file: spendFile(HARNESS_ROOT, env),
    ...(input.overlayFile ? { settings_overlay: input.overlayFile } : {}),
  };
}

/** What a build keeps of `--settings` and `--model`, as one settings file to lay over the shipped one next time. */
export function keptSettings(overlayFile: string | undefined, model: string | undefined): string {
  if (!model) return overlayFile ? readFileSync(overlayFile, 'utf8') : '';
  return stringify({ ...(overlayFile ? readYaml(overlayFile) : {}), model });
}

/** The key values, for src/models and the picture search only. Never store, print or pass them to a child process. */
export function loadKeys(input: Pick<ConfigInput, 'envFile' | 'env'> = {}): Partial<Record<KeyName, string>> {
  const env = readEnv(input.envFile ?? ENV_FILES, input.env ?? process.env);
  const found: Partial<Record<KeyName, string>> = {};
  for (const [key, names] of Object.entries(KEY_NAMES) as [KeyName, string[]][]) {
    const value = names.map((n) => env[n]).find(Boolean);
    if (value) found[key] = value;
  }
  return found;
}

const isMap = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Maps are merged, everything else (lists too) is replaced by what stands on top. */
function laidOver(under: Record<string, unknown>, over: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...under };
  for (const [name, value] of Object.entries(over)) out[name] = isMap(value) && isMap(out[name]) ? laidOver(out[name], value) : value;
  return out;
}

function readYaml(file: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = parse(readFileSync(file, 'utf8'), { merge: true });
  } catch (error) {
    throw refused(file, [(error as { code?: unknown }).code === 'ENOENT' ? 'there is no such file' : messageOf(error)]);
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

/** The names the schema knows at one place. Under a map of free names (`plugins`) every entry has the same ones. */
function namesAt(schema: unknown, path: PropertyKey[]): string[] {
  let at = schema as { shape?: Record<string, unknown>; valueType?: unknown; unwrap?: () => unknown } | undefined;
  for (const step of path) {
    at = (at?.shape ? at.shape[String(step)] : at?.valueType) as typeof at;
    while (at && !at.shape && at.unwrap) at = at.unwrap() as typeof at;
  }
  return Object.keys(at?.shape ?? {});
}

/** `skills:` names folders of skills/. */
function unknownSkills(wanted: Settings['skills']): string[] {
  if (!wanted) return [];
  const there = readdirSync(join(HARNESS_ROOT, 'skills'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  return Object.entries(wanted).flatMap(([job, names]) => names.filter((name) => !there.includes(name)).map((name) => {
    const near = nearest(name, there);
    return `skills.${job}: there is no skill "${name}".${near ? ` Did you mean "${near}"?` : ''}`;
  }));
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
