/** createModelPort: every model call of the harness goes through here. `config.live` is the only switch for real calls. */
import type { Clock, HarnessConfig, ModelPort, ResolvedModel, StateStore } from '../contracts/index.ts';
import { ask } from './ask.ts';
import { Breaker } from './breaker.ts';
import { Limiter } from './limiter.ts';
import { Money } from './money.ts';
import { defaultPractice } from './practice/default.ts';
import { createPracticeModel } from './practice/model.ts';
import type { PracticeModel } from './practice/model.ts';
import { probeModels } from './probe.ts';
import { resolveModel } from './resolve.ts';
import { sortProblem, waitMs } from './sort.ts';
import { streamFor } from './stream.ts';
import type { StreamParts } from './stream.ts';
import { WarmFronts } from './warm.ts';

export interface ModelPortDeps {
  config: HarnessConfig;
  state: StateStore;
  clock: Clock;
  env?: Record<string, string | undefined>; // where the vendor keys are; default: process.env
  practice?: PracticeModel; // who answers when the build is not live
  random?: () => number;
}

export function createModelPort(deps: ModelPortDeps): ModelPort {
  const { config, state, clock } = deps;
  const { settings } = config;
  const random = deps.random ?? Math.random;
  const limiters = new Map<string, Limiter>();
  const breakers = new Map<string, Breaker>();
  const parts: StreamParts = {
    config, state, clock, env: deps.env ?? process.env,
    practice: deps.practice ?? createPracticeModel(defaultPractice(() => null)),
    money: new Money(config, state), warm: new WarmFronts(clock, settings.cache),
    limiter: (m) => keep(limiters, `${m.record.vendor}|${m.record.id}`, () => new Limiter({ clock, max: settings.workers.max, calmMs: settings.rate.calm_s * 1000, ageMs: settings.queue.age_step_min * 60_000 })),
    breaker: (m) => keep(breakers, m.record.vendor, () => new Breaker(clock, settings.outage.max_min * 60_000)),
  };
  const port: ModelPort = {
    resolve: (job, o) => resolveModel(config, job, o?.backup),
    streamFor: (model: ResolvedModel, who) => streamFor(parts, model, who),
    sort: sortProblem,
    waitBeforeRetry: (problem, attempt, message = '') => waitMs(problem, attempt, message, settings.retry, random()),
    ask: (job, who, prompt) => ask(port, clock, () => state.ledger.spent(who.task ? { task: who.task } : { job }), job, who, prompt),
    probe: (jobs) => probeModels(port, config, state.hasBuild() ? state.build().id : 'probe', jobs),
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
