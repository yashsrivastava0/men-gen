/** createModelPort: every model call of the harness goes through here. `config.live` is the only switch for real calls. */
import type { CallIdentity, Clock, HarnessConfig, IntakeItem, JobName, ModelPort, ResolvedModel, StateStore } from '../contracts/index.ts';
import { useProxy } from '../core/index.ts';
import { ask } from './ask.ts';
import { Breaker } from './breaker.ts';
import { Limiter } from './limiter.ts';
import { Money } from './money.ts';
import { defaultPractice } from './practice/default.ts';
import { createPracticeModel } from './practice/model.ts';
import type { PracticeModel } from './practice/model.ts';
import { probeModels } from './probe.ts';
import { resolveModel } from './resolve.ts';
import { otherModelHelps, plainWords, sortProblem, waitMs } from './sort.ts';
import { streamFor } from './stream.ts';
import type { SearchOptions, StreamParts } from './stream.ts';
import { builtByRealModels, VendorTotals } from './totals.ts';
import { WarmFronts } from './warm.ts';

export interface ModelPortDeps {
  config: HarnessConfig;
  state: StateStore;
  clock: Clock;
  env?: Record<string, string | undefined>; // where the vendor keys are; default: process.env
  practice?: PracticeModel; // who answers when the build is not live
  spendFile?: string; // what every build has spent with each vendor; used only for real calls
  maxRunMicroUsd?: number; // `--max-usd`: the most this process may spend
  random?: () => number;
}

/** ModelPort plus one question answered with the vendor's own web search (web_search, src/tools). */
export type ModelPortWithSearch = ModelPort & {
  search(job: JobName, who: Omit<CallIdentity, 'job'>, prompt: { system: string; user: string }, o: Omit<SearchOptions, 'done'>): Promise<{ text: string; cost_micro_usd: number; searches: number }>;
};

export function createModelPort(deps: ModelPortDeps): ModelPortWithSearch {
  const { config, state, clock } = deps;
  const { settings } = config;
  if (config.live) useProxy(deps.env ?? process.env);
  const random = deps.random ?? Math.random;
  const limiters = new Map<string, Limiter>();
  const real = new Map<string, boolean>();
  const breakers = new Map<string, Breaker>();
  const parts: StreamParts = {
    config, state, clock, env: deps.env ?? process.env,
    practice: deps.practice ?? createPracticeModel(defaultPractice(() => null)),
    money: new Money(config, state, deps.maxRunMicroUsd), warm: new WarmFronts(clock, settings.cache),
    totals: config.live && deps.spendFile ? new VendorTotals(deps.spendFile, settings.budget.vendor_total ?? {}) : null,
    notForPractice: (build) => !config.live && !!deps.spendFile && keep(real, build, () => builtByRealModels(deps.spendFile!, build)),
    limiter: (m) => keep(limiters, `${m.record.vendor}|${m.record.id}`, () => new Limiter({ clock, max: settings.workers.max, calmMs: settings.rate.calm_s * 1000, ageMs: settings.queue.age_step_min * 60_000 })),
    breaker: (m) => keep(breakers, `${m.record.vendor}|${m.record.id}`, () => new Breaker(clock, settings.outage.max_min * 60_000)),
  };
  const answered = new Map<string, IntakeItem[]>(); // of this process only: the next start asks again
  const spent = (job: JobName, who: Omit<CallIdentity, 'job'>) => () => state.ledger.spent(who.task ? { task: who.task } : { job });
  const port: ModelPortWithSearch = {
    resolve: (job, o) => resolveModel(config, job, o?.backup),
    streamFor: (model: ResolvedModel, who) => streamFor(parts, model, who),
    sort: sortProblem,
    otherModelHelps,
    plainWords,
    stopsAt: () => parts.money.stopsAt,
    waitBeforeRetry: (problem, attempt, message = '') => waitMs(problem, attempt, message, settings.retry, random()),
    ask: (job, who, prompt) => ask(port, clock, spent(job, who), job, who, prompt),
    search: async (job, who, prompt, o) => {
      let searches = 0;
      const answer = await ask(port, clock, spent(job, who), job, who, prompt, { search: { ...o, done: (found) => (searches = found) } });
      return { ...answer, searches };
    },
    probe: async (jobs) => {
      // the command asks before it starts and phase 0 asks again: what answered a moment ago is not paid twice
      const key = [...jobs].sort().join();
      const known = answered.get(key);
      if (known) return known;
      const items = await probeModels(port, clock, config, state.hasBuild() ? state.build().id : 'probe', jobs);
      if (!items.some((i) => i.level === 'block' && i.verdict !== 'pass')) answered.set(key, items);
      return items;
    },
    room: (job) => parts.limiter(resolveModel(config, job)).admits(),
    warmed: (job, key) => parts.warm.has(resolveModel(config, job).record, job, key),
  };
  return port;
}

function keep<T>(map: Map<string, T>, key: string, make: () => T): T {
  const found = map.get(key) ?? make();
  map.set(key, found);
  return found;
}
