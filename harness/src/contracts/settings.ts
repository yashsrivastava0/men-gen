/** The shape of config/settings.yaml and config/models.yaml. Keys are the names in those files. */
import type { JobName, RoleName } from './names.ts';

export type Level = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface JobSettings {
  model: string; // a tier name (strong, builder, middle, cheap, other, checker) or a model ID
  level: Level;
  backup: string;
  output: number;
  pictures: 'required' | 'allowed' | 'no';
  parallel: number;
  soft_cap?: number;
}

/** One MCP server (`plugins:`): the roles named here get the tools named here, beside their own. */
export interface PluginSettings {
  command: string[];
  /** names of variables the server is given, besides PATH and HOME */
  env?: string[];
  jobs: RoleName[];
  tools: string[];
  /** for the start, and for each call */
  timeout_s?: number;
}

export interface Settings {
  /** one model for every job (`--model` sets it too); the tiers then count for nothing */
  model?: string;
  tiers: Record<string, string>;
  jobs: Record<JobName, JobSettings>;
  plugins?: Record<string, PluginSettings>;
  /** libraries the owner adds to every app, by name: the exact version and what it is for */
  libraries?: Record<string, { version: string; use: string }>;
  /** skills a role reads besides its own (`skills:`) */
  skills?: Partial<Record<RoleName, string[]>>;
  context: { reserve: number; margin: number; handovers_per_task: number };
  pictures: { max: number; max_side_px: number };
  cache: { life_front: string; life_turns: string; anchor_picture: boolean };
  retry: { per_request: number; first_wait_s: number; max_wait_s: number };
  stream: { first_event_s: number; silence_s: number; silence_s_high_effort: number };
  workers: { max: number; lanes_per_group: number };
  trials: { max: number };
  checks: { max: number };
  gate: { batch_max: number; batch_wait_s: number; max_wait_s: number };
  fanout: { stagger_s: number; warm_timeout_s: number };
  rate: { calm_s: number };
  outage: { max_min: number };
  tries: { per_fault: number; per_task: number };
  repairs: { per_group: number; per_screen: number };
  repair: { placeholders_max: number };
  tests: { ahead: number; per_screen_max: number | null; reruns: number; min_pass_share: number | null };
  review: { rounds: number };
  quality: { look_axes_min: number | null };
  request: { max: number; timeout_min: number };
  change: { editor_screens: number };
  task: {
    turns_max: Record<RoleName, number>;
    cost_max: Record<RoleName, number>;
    minutes_max: number;
    stall_s: number;
    disputes_max: number;
  };
  /** `vendor_total`: the most every build together may spend with a vendor, ever (kept in the spend file) */
  budget: { build: number; phase: number; warn_at: number; vendor_total?: Record<string, number> };
  intake: { screens_max: number; file_max: number; ready_ttl: number; allow_unverified_hash: boolean };
  backpressure: { trial_queue: number; fixer_queue: number; gate_queue: number };
  queue: { age_step_min: number };
  machine: { builds_max: number };
  disk: { free_min_gb: number };
  preview: { wait_for_examples: boolean; port: number };
  write: { max_bytes: number };
}

/** One capability record for each model (design 6.11). Prices: micro-USD per million tokens. */
export interface ModelRecord {
  id: string; // the key in models.yaml
  vendor: string;
  window: number;
  max_output: number;
  cache: {
    kind: 'marks' | 'breakpoints' | 'automatic' | 'none';
    marks?: number;
    breakpoints?: number;
    lookback?: number;
    min_tokens: number;
    lives: string[];
    warm_after: 'first_event' | 'first_reply';
    key_rule: 'none' | 'build' | 'rate';
  };
  system_mid_conversation: boolean;
  note_role: 'system' | 'user';
  levels: Level[];
  level_floor?: Level;
  pictures: { input: boolean; in_results: boolean; patch_px: number; max_per_request: number };
  price: { input: number; output: number; read: number; write_short: number; write_long: number };
  /** a model the vendor gives away: only then may a price be zero */
  free?: boolean;
  price_step?: { above: number; input_times: number; output_times: number };
  /** how many tokens a conversation may grow to; without it, the price step is the limit, else the window */
  context_cap?: number;
  /** a stream quiet for this long is cut, where that is sooner than `stream.silence_s...` says */
  silence_s?: number;
}

export interface HarnessConfig {
  settings: Settings;
  models: Record<string, ModelRecord>;
  /** true only when LLM_MODE=live: the one switch for paid calls (repository rule 13) */
  live: boolean;
  /** names of the keys that are set; values are read only by src/models and src/tools/find-image */
  keys: { anthropic: boolean; openai: boolean; google: boolean; pexels: boolean; openrouter?: boolean; groq?: boolean; meta?: boolean };
  /** every model a job could get with these settings, whichever keys are set: whose key is worth asking for */
  choices?: string[];
  /** the file in which the spend of all builds is added up; only real calls write it */
  spend_file?: string;
  /** the file given with `--settings`, laid over config/settings.yaml */
  settings_overlay?: string;
}
