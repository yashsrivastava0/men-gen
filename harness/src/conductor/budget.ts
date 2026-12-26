/** Money: what a first request may cost, and a budget the user raised (design 4.15). */
import type { HarnessConfig, JobName, ModelPort, StateStore } from '../contracts/index.ts';

const FIRST_INPUT_TOKENS = 60_000; // the front a screen worker reads (design 9.2)

/** Worst case of a first request: the whole front unread from cache, plus the full output cap. */
export function firstRequestCost(port: ModelPort, job: JobName): number {
  const m = port.resolve(job);
  return Math.ceil((FIRST_INPUT_TOKENS * m.record.price.input + m.output * m.record.price.output) / 1_000_000);
}

/** The build record has no field for it, so a raised budget is kept as an event and read back at start. */
export function raiseBudget(config: HarnessConfig, state: StateStore, build: number): void {
  config.settings.budget.build = build;
  config.settings.budget.phase = Math.max(config.settings.budget.phase, build);
  state.emit('build.changed', { budget_micro_usd: build });
}
export function readBudget(config: HarnessConfig, state: StateStore): void {
  const raised = state.events().findLast((e) => typeof e.data.budget_micro_usd === 'number')?.data.budget_micro_usd;
  if (typeof raised === 'number' && raised > config.settings.budget.build) {
    config.settings.budget.build = raised;
    config.settings.budget.phase = Math.max(config.settings.budget.phase, raised);
  }
}
