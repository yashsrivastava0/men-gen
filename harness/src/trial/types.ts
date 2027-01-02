/** The contract types the trials use, plus the shape of the app's test switches (template/runtime/contract.ts, copied because the app is its own project). */
export type * from '../contracts/index.ts';

export interface StartingState {
  base: string;
  now?: string;
  time_zone?: string; // design 7.8 writes it under `clock`; both places are read
  clock?: { time_zone?: string };
  user?: string | null;
  route?: { name: string; values?: Record<string, unknown> };
  device?: { size?: string; look?: 'light' | 'dark'; text_scale?: number; reduced_motion?: boolean };
  [more: string]: unknown;
}

/** window.__mde */
export interface Switches {
  ready: boolean;
  load(state: StartingState): Promise<void>;
  idle(timeoutMs?: number): Promise<{ idle: boolean; waitingFor: string[] }>;
  screen(): { screen: string; route: string; values: Record<string, unknown> };
  go(route: string, values?: Record<string, unknown>): void;
  signInAs(user: string | null): Promise<void>;
  look(o: { dark?: boolean; largeText?: boolean; reducedMotion?: boolean; effects?: boolean }): void;
  /** the clock of the app; not there in an app of an older template */
  clock?: { advance(ms: number): Promise<void> };
}
