/** What every command gets: the terminal, the builds folder and the function that puts a harness together. */
import type {
  BuildPaths, Conductor, HarnessConfig, IntakeResult, StateStore,
} from '../contracts/index.ts';

/** What `composeHarness` of src/compose gives back. */
export interface Harness {
  config: HarnessConfig;
  paths: BuildPaths;
  state: StateStore;
  conductor: Conductor;
  web(port: number, o?: { studio?: boolean; log?: (line: string) => void }): Promise<{ url: string; stop(): Promise<void> }>;
  intake(o: IntakeRequest): Promise<IntakeResult>;
  keepSettings?(): Promise<void>;
  close(): Promise<void>;
}
export interface IntakeRequest {
  bookDir: string;
  answers: { country: string | null; currency: string | null };
  allowUnverifiedHash?: boolean;
  inputsDir?: string;
}
export interface RunOverrides { settingsFile?: string; model?: string; maxRunMicroUsd?: number }
export type Compose = (o: { buildsDir: string; app: string; env: NodeJS.ProcessEnv } & RunOverrides) => Promise<Harness>;

export interface CliContext {
  out(line: string): void;
  err(line: string): void;
  env: NodeJS.ProcessEnv;
  buildsDir: string;
  compose: Compose;
  loadConfig(env: NodeJS.ProcessEnv, settingsFile?: string, model?: string): Promise<HarnessConfig>;
  /** asks on the terminal; null when nobody can answer */
  ask(question: string): Promise<string | null>;
  openUrl(url: string): Promise<void>;
  onInterrupt(fn: () => void): () => void;
  /** resolves when the process is told to end while the page is open */
  exitNow(code: number): void;
}

export function modeLine(config: HarnessConfig): string {
  const mode = config.live
    ? 'Live: real models, real cost. The money limit is in force.'
    : 'Practice model: no real AI, no cost. Set LLM_MODE=live for real models.';
  return [
    mode,
    ...(config.settings_overlay ? [`Settings laid over config/settings.yaml: ${config.settings_overlay}`] : []),
    ...(config.settings.model ? [`One model for every job: ${config.settings.model}`] : []),
  ].join('\n');
}

/** Under ten cents with four decimals: a whole task on a cheap model costs less than one cent, and that is not nothing. */
export function money(microUsd: number): string {
  return `USD ${(microUsd / 1_000_000).toFixed(microUsd > 0 && microUsd < 100_000 ? 4 : 2)}`;
}
