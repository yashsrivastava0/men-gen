import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { endable, intakeOfBuild, opHelpFor, opHelpLine, plainQuestionIds, rememberLock } from '../../../src/compose/adapters.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { createState } from '../../../src/state/index.ts';
import type { BuildRecord, BuildSnapshot, Conductor, IntakeInput, IntakeResult, StateStore } from '../../../src/contracts/index.ts';

const intakeWith = (hash: string) => async (input: IntakeInput): Promise<IntakeResult> =>
  ({ report: { result: input.allowUnverifiedHash ? 'ready' : 'blocked' } as IntakeResult['report'], bookHash: hash, model: {} as IntakeResult['model'] });
const stateWith = (hash: string | null) => ({ hasBuild: () => hash !== null, build: () => ({ book_hash: hash }) as BuildRecord });

describe('reading the book again inside a build', () => {
  it('accepts an unverified book only when exactly this book was accepted at the start', async () => {
    const read = async (built: string | null, now: string) => (await intakeOfBuild(stateWith(built), intakeWith(now))({} as IntakeInput)).report.result;
    expect(await read('same', 'same')).toBe('ready');
    expect(await read('same', 'changed')).toBe('blocked');
    expect(await read(null, 'same')).toBe('blocked');
    expect(await read('', '')).toBe('blocked');
  });
});

describe('the lock and the end of a build', () => {
  type Listener = Parameters<StateStore['subscribe']>[0];
  function fake(status: string) {
    const listeners = new Set<Listener>();
    const said: string[] = [];
    let current = status;
    let finish = () => {};
    const set = (next: string) => { current = next; for (const l of listeners) l({} as never); };
    const state = {
      hasBuild: () => true, build: () => ({ status: current }) as BuildRecord,
      subscribe: (fn: Listener) => { listeners.add(fn); return () => void listeners.delete(fn); },
    };
    const conductor: Conductor = {
      start: () => { said.push('start'); return current === 'running' ? new Promise<void>((resolve) => { finish = () => resolve(); }) : Promise.resolve(); },
      act: async (a) => { said.push(a.do); if (a.do === 'stop') { set('stopping'); setTimeout(() => { set('stopped'); finish(); }, 5); } return { ok: true, say: '' }; },
      snapshot: () => ({}) as BuildSnapshot, onlyChecks: () => false,
    };
    return { state, conductor, said, status: () => current };
  }

  it('gives back a lock that the conductor kept, once', async () => {
    let released = 0;
    const real = { lock: async () => ({ release: async () => { released += 1; } }) } as unknown as StateStore;
    const lock = rememberLock(real);
    await lock.release();
    expect([lock.held(), released]).toEqual([false, 0]);
    await lock.state.lock();
    expect(lock.held()).toBe(true);
    await lock.release();
    await lock.release();
    expect([lock.held(), released]).toEqual([false, 1]);
  });

  it('starts a waiting build before a wish, but not before "resume"', async () => {
    const f = fake('needs_user');
    let held = false;
    const conductor = endable(f.conductor, f.state, () => held);
    await conductor.act({ do: 'resume' });
    await conductor.act({ do: 'wish', text: 'bigger letters' });
    held = true;
    await conductor.act({ do: 'pause' });
    expect(f.said).toEqual(['resume', 'start', 'wish', 'pause']);
  });

  it('stops a build that still runs and waits until it is stopped; leaves a waiting one alone', async () => {
    const waiting = fake('needs_user');
    await endable(waiting.conductor, waiting.state, () => true).end();
    expect(waiting.said).toEqual([]);
    const f = fake('running');
    const conductor = endable(f.conductor, f.state, () => true);
    const run = conductor.start();
    await conductor.end();
    await run;
    expect(f.said).toEqual(['start', 'stop']);
    expect(f.status()).toBe('stopped');
  });
});

describe('the questions of the conductor', () => {
  it('are kept by the real store although their IDs hold a ":", and come back with the same ID', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'compose-'));
    try {
      const state = plainQuestionIds(await createState(buildPaths(dir, 'demo')));
      const question = { task: null, text: 'Try again?', options: ['Try again', 'Stop'], answer: null, asked: '2026-12-27T10:00:00.000Z', answered: null };
      await state.saveQuestion({ ...question, id: 'job:intake:1' });
      await state.saveQuestion({ ...question, id: 'country' });
      await state.saveQuestion({ ...question, id: 'job:intake:1', answer: 'Stop' });
      expect(state.questions().map((q) => [q.id, q.answer])).toEqual([['job:intake:1', 'Stop'], ['country', null]]);
      await state.flush();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('what a role reads about model operations', () => {
  it('is text for a role that changes the model and nothing for the others', () => {
    expect(opHelpFor('art-director')).toContain('look.set(');
    expect(opHelpFor('screen')).toBe('');
    expect(opHelpLine('look.set')).toContain('why');
  });
});
