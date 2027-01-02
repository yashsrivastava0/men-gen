/** Ctrl+C in the middle of checks that take minutes: seen in a practice build, 293 s in the whole-app check and 360 s at the gate. */
import { expect, it, vi } from 'vitest';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { drive } from '../../../src/cli/drive.ts';

// the command takes its timer from here: it follows the pretend clock too
vi.mock('node:timers', () => ({ setTimeout: (fn: () => void, ms: number) => globalThis.setTimeout(fn, ms) }));

function running(onlyChecks: () => boolean) {
  const did: string[] = [];
  let press = (): void => {};
  let rest = (): void => {};
  const build = { app: 'app', status: 'running', phase: '5', paused_because: null as string | null };
  const ctx = {
    out: (line: string) => did.push(line), err: () => {}, env: {}, openUrl: async () => {}, onInterrupt: (fn: () => void) => { press = fn; return () => {}; },
    exitNow: (code: number) => { did.push(`exit ${code}`); rest(); },
  } as unknown as CliContext;
  const harness = {
    config: { live: false, settings: { intake: {}, preview: { port: 0 } } }, paths: { root: '/nowhere' },
    state: { subscribe: () => () => {}, flush: async () => { did.push('saved'); } },
    conductor: {
      start: () => new Promise<void>((resolve) => { rest = resolve; }), onlyChecks,
      act: async () => { Object.assign(build, { status: 'paused', paused_because: 'Paused.' }); return { ok: true, say: '' }; },
      snapshot: () => ({ build, phases: [], questions: [], changes: [], tasks: [], honest: {} }),
    },
  } as unknown as Harness;
  const done = drive(ctx, harness, { web: false, port: null, yes: false });
  return { did, done, press: () => press(), rest: () => rest() };
}

it('the command saves and ends after a few seconds when only checks made by code still run', async () => {
  vi.useFakeTimers();
  try {
    const r = running(() => true);
    await vi.advanceTimersByTimeAsync(100);
    r.press();
    await vi.advanceTimersByTimeAsync(2000);
    expect(r.did).toEqual([]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(r.did.slice(0, 3)).toEqual(['saved', 'Everything is saved. To go on: node src/cli/main.ts resume app', 'exit 4']);
  } finally { vi.useRealTimers(); }
});

it('what a worker does is waited for, however long it takes', async () => {
  vi.useFakeTimers();
  try {
    const r = running(() => false);
    await vi.advanceTimersByTimeAsync(100);
    r.press();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(r.did).toEqual([]);
    r.rest();
    expect(await r.done).toBe(4);
  } finally { vi.useRealTimers(); }
});
