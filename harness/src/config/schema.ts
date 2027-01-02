/** What config/settings.yaml and config/models.yaml may hold (design 6.11). An unknown name is refused, never ignored. */
import { z } from 'zod';
import { JOBS, ROLES } from '../contracts/index.ts';
import type { ModelRecord, Settings } from '../contracts/index.ts';

const count = z.number().int().min(0).max(1_000_000_000);
const some = z.number().int().min(1).max(1_000_000_000);
const share = z.number().gt(0).max(1);
const money = z.number().int().min(1).max(10_000_000_000);
const level = z.enum(['low', 'medium', 'high', 'xhigh', 'max']);
const life = z.string().regex(/^\d+[mh]$/, 'a time such as 5m or 1h');

const job = z.strictObject({
  model: z.string().min(1), level, backup: z.string().min(1), output: some,
  pictures: z.enum(['required', 'allowed', 'no']), parallel: z.number().int().min(1).max(100), soft_cap: some.optional(),
});
const perRole = (value: z.ZodNumber) => z.strictObject(Object.fromEntries(ROLES.map((r) => [r, value])) as Record<(typeof ROLES)[number], z.ZodNumber>);

/** An MCP server and who may use which of its tools. The plug-in's name stands before every tool name, so it is short and plain. */
const pluginName = z.string().max(32).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const plugin = z.strictObject({
  command: z.array(z.string().min(1)).min(1),
  env: z.array(z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, 'the name of a variable, never its value')).optional(),
  jobs: z.array(z.enum(ROLES, { error: (issue) => `there is no job "${String(issue.input)}". There are: ${ROLES.join(', ')}` })).min(1),
  tools: z.array(z.string().min(1)).min(1),
  timeout_s: z.number().int().min(1).max(600).optional(),
});
const skillNames = z.array(z.string().min(1)).optional();

/** A tier is one model or a list in order of choice; the file may write either. */
const choices = z.union([z.string().min(1).transform((id) => [id]), z.array(z.string().min(1)).min(1)]);
/** The settings as the file holds them, before `choose-models.ts` picks one model for each tier. */
export type FileSettings = Omit<Settings, 'tiers'> & { tiers: Record<string, string[]> };

export const settingsSchema: z.ZodType<FileSettings> = z.strictObject({
  model: z.string().min(1).optional(),
  tiers: z.record(z.string(), choices),
  jobs: z.strictObject(Object.fromEntries(JOBS.map((j) => [j, job])) as Record<(typeof JOBS)[number], typeof job>),
  context: z.strictObject({ reserve: count, margin: z.number().min(0).max(0.9), handovers_per_task: count }),
  pictures: z.strictObject({ max: count, max_side_px: z.number().int().min(64).max(8000) }),
  cache: z.strictObject({ life_front: life, life_turns: life, anchor_picture: z.boolean() }),
  retry: z.strictObject({ per_request: z.number().int().min(0).max(20), first_wait_s: z.number().gt(0).max(3600), max_wait_s: z.number().gt(0).max(86_400) }),
  stream: z.strictObject({ first_event_s: some, silence_s: some, silence_s_high_effort: some }),
  workers: z.strictObject({ max: z.number().int().min(1).max(100), lanes_per_group: z.number().int().min(1).max(7) }),
  trials: z.strictObject({ max: z.number().int().min(1).max(20) }),
  checks: z.strictObject({ max: z.number().int().min(1).max(20) }),
  gate: z.strictObject({ batch_max: z.number().int().min(1).max(50), batch_wait_s: count, max_wait_s: some }),
  fanout: z.strictObject({ stagger_s: z.number().min(0).max(600), warm_timeout_s: some }),
  rate: z.strictObject({ calm_s: some }),
  outage: z.strictObject({ max_min: some }),
  tries: z.strictObject({ per_fault: z.number().int().min(1).max(20), per_task: z.number().int().min(1).max(100) }),
  repairs: z.strictObject({ per_group: z.number().int().min(1).max(100), per_screen: z.number().int().min(1).max(100) }),
  repair: z.strictObject({ placeholders_max: count }),
  tests: z.strictObject({ ahead: count, per_screen_max: some.nullable(), reruns: z.number().int().min(0).max(20), min_pass_share: share.nullable() }),
  review: z.strictObject({ rounds: z.number().int().min(0).max(10) }),
  quality: z.strictObject({ look_axes_min: z.number().min(0).nullable() }),
  request: z.strictObject({ max: count, timeout_min: some }),
  change: z.strictObject({ editor_screens: count }),
  task: z.strictObject({ turns_max: perRole(some), cost_max: perRole(money), minutes_max: some, stall_s: some, disputes_max: count }),
  budget: z.strictObject({ build: money, phase: money, warn_at: share, vendor_total: z.record(z.string(), money).optional() }),
  intake: z.strictObject({ screens_max: some, file_max: some, ready_ttl: some, allow_unverified_hash: z.boolean() }),
  backpressure: z.strictObject({ trial_queue: some, fixer_queue: some, gate_queue: some }),
  queue: z.strictObject({ age_step_min: some }),
  machine: z.strictObject({ builds_max: some }),
  disk: z.strictObject({ free_min_gb: z.number().min(0) }),
  preview: z.strictObject({ wait_for_examples: z.boolean(), port: z.number().int().min(1024).max(65_535) }),
  write: z.strictObject({ max_bytes: some }),
  // web_fetch and web_search for the fixer (design 5.3). Left out or `enabled: false`: the fixer has no web.
  web: z.strictObject({
    enabled: z.boolean(),
    domains: z.array(z.string().regex(/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/, 'a site name such as docs.expo.dev')),
    calls_max: count, max_bytes: some, timeout_s: some,
    search_uses: z.number().int().min(1).max(5),
    search_price: count, // micro-USD the vendor charges for one search, on top of the tokens
  }).optional(),
  libraries: z.record(z.string().regex(/^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/, 'the name of a package'), z.strictObject({
    version: z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, 'an exact version such as 4.1.0, never a range'),
    use: z.string().min(1).max(200),
  })).optional(),
  plugins: z.record(pluginName, plugin, { error: (issue) => (issue.code === 'invalid_key' ? 'a plug-in is named with small letters, digits and -, at most 32' : undefined) }).optional(),
  // which skills exist is seen in skills/ (src/config/index.ts); a third try reads those of its task's own role
  skills: z.strictObject(Object.fromEntries(ROLES.map((r) => [r, skillNames])) as Record<(typeof ROLES)[number], typeof skillNames>).optional(),
});

export const modelSchema: z.ZodType<Omit<ModelRecord, 'id'>> = z.strictObject({
  vendor: z.string().min(1), window: some, max_output: some,
  cache: z.strictObject({
    kind: z.enum(['marks', 'breakpoints', 'automatic', 'none']), marks: some.optional(), breakpoints: some.optional(),
    lookback: some.optional(), min_tokens: count, lives: z.array(life), warm_after: z.enum(['first_event', 'first_reply']),
    key_rule: z.enum(['none', 'build', 'rate']),
  }),
  system_mid_conversation: z.boolean(), note_role: z.enum(['system', 'user']), levels: z.array(level).min(1),
  level_floor: level.optional(),
  pictures: z.strictObject({ input: z.boolean(), in_results: z.boolean(), patch_px: some, max_per_request: count }),
  price: z.strictObject({ input: count, output: count, read: count, write_short: count, write_long: count }),
  free: z.boolean().optional(),
  price_step: z.strictObject({ above: some, input_times: z.number().min(1), output_times: z.number().min(1) }).optional(),
  context_cap: some.optional(),
  silence_s: some.optional(),
}).superRefine((record, check) => {
  // a price that is missing or zero would let a call count as free against the money limit
  if (record.free) return;
  for (const [name, value] of Object.entries(record.price)) {
    if (value === 0) check.addIssue({ code: 'custom', path: ['price', name], message: 'a price is above zero, unless the record says free: true' });
  }
});
