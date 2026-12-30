/** While a build runs on a Mac, sleep is held off (design 4.14). On another system nothing happens. No Mac was used here. */
import { describe, expect, it, vi } from 'vitest';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { holdSleep } from '../../../src/core/index.ts';
import { drive, live, newDisk } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

function pretendMac() {
  const ran: unknown[][] = [];
  const kill = vi.fn();
  const run = ((...args: unknown[]) => { ran.push(args.slice(0, 2)); return { on: () => {}, unref: () => {}, kill }; }) as never;
  return { ran, kill, run };
}

describe('holding sleep off', () => {
  it('on a Mac runs `caffeinate -i -w <pid>` until it is released', () => {
    const mac = pretendMac();
    const release = holdSleep({ platform: 'darwin', pid: 42, run: mac.run });
    expect(mac.ran).toEqual([['caffeinate', ['-i', '-w', '42']]]);
    expect(mac.kill).not.toHaveBeenCalled();
    release();
    expect(mac.kill).toHaveBeenCalledOnce();
  });

  it('on Linux does nothing at all', () => {
    const mac = pretendMac();
    holdSleep({ platform: 'linux', run: mac.run })();
    expect([mac.ran, mac.kill.mock.calls]).toEqual([[], []]);
  });

  it('is held while workers work and given back when the build waits for a person', async () => {
    let held = 0;
    const whileWorking: number[] = [];
    hooks.change = (deps) => {
      (deps as ConductorDeps).holdSleep = () => { held += 1; return () => void (held -= 1); };
    };
    const disk = newDisk();
    const l = live(disk, { worker: () => { whileWorking.push(held); return null; } });
    for (let turn = 0; turn < 10 && disk.build.phase !== 'preview1'; turn += 1) {
      await drive(l, l.conductor.start());
      const q = disk.questions.find((x) => x.answer === null);
      if (q && q.id !== 'preview1') await drive(l, l.conductor.act({ do: 'answer', question: q.id, text: q.options[0]! }));
    }
    expect([disk.build.phase, disk.build.status]).toEqual(['preview1', 'needs_user']);
    expect(whileWorking.length).toBeGreaterThan(5);
    expect(new Set(whileWorking)).toEqual(new Set([1]));
    expect(held).toBe(0);
  }, 60_000);
});
