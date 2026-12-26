/** The one runtime of the app: the plain parts, joined with the generated files, the phone and its storage. */
import { app } from '@generated/app';
import { calls } from '@generated/calls';
import { outputs } from '@generated/schemas';
import { sharedSpecs } from '@generated/shared-values';
import * as stateKeep from '../../shared/rules/state-keep';
import type { CallSpec, SharedSpec } from '../contract';
import type { ClientPorts } from './client/call';
import { front } from './moving/front';
import { createRuntime } from './runtime-core';
import { firstRun, phoneKept, phoneSlot, secureKept, serverBase } from './state/device';
import { keyOf } from './state/kept';
import type { KeepRules } from './state/shared-core';

const specs = sharedSpecs as Record<string, SharedSpec>;
export const runtime = createRuntime({
  app: app.slug,
  version: process.env.EXPO_PUBLIC_MDE_VERSION ?? String(app.modelVersion),
  calls: calls as Record<string, CallSpec>,
  schemas: { outputs: outputs as unknown as ClientPorts['schemas']['outputs'] },
  sharedSpecs: specs,
  keep: ((stateKeep as { keep?: unknown }).keep ?? {}) as KeepRules,
  fetch: (url, init) => fetch(url, init),
  phone: phoneKept,
  secure: secureKept,
  slot: phoneSlot(),
  base: serverBase,
  screen: () => front.get().screen,
  timers: { realNow: () => Date.now(), setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) },
});

let started: Promise<void> | null = null;
/** Reads the stored values; no guard and no screen may run before it is over. */
export function startRuntime(): Promise<void> {
  if (!started) {
    firstRun(Object.values(specs).filter((s) => s.keptIn === 'secure').map((s) => keyOf(runtime.place(), null, `shared.${s.name}`)));
    started = runtime.start();
  }
  return started;
}
export const sharedReady = startRuntime;
