import { describe, expect, it } from 'vitest';
import { live, newDisk, play, drive, type Disk } from './pretend.ts';

const keys = (d: Disk): string[] => d.tasks.map((t) => String(t.brief.key)).sort();
const byKey = (d: Disk, key: string) => d.tasks.find((t) => t.brief.key === key)!;

describe('a whole pretend build of 8 screens in 3 groups', () => {
  it('ends finished, tests before screens, hard screen first, no shared folder, never too many workers', async () => {
    const l = live(newDisk());
    await play(l);
    expect(l.disk.build).toMatchObject({ status: 'finished', phase: 'preview2', store: 'pg' });
    expect(l.disk.tasks.every((t) => t.status === 'done')).toBe(true);
    expect(l.overlaps).toEqual([]);
    expect(l.most()).toBeLessThanOrEqual(10);
    expect(l.most()).toBeGreaterThan(2);
    const at = (key: string): number => l.starts.find((s) => s.key === key)!.at;
    for (let i = 1; i <= 8; i += 1) expect(at(`tests:SCR-00${i}`)).toBeLessThan(at(`screen:SCR-00${i}`));
    // S3: the others no longer wait for the hardest screen to pass; it only starts no later than they do
    for (const id of ['002', '003', '006', '007', '008']) expect(at('screen:SCR-005')).toBeLessThanOrEqual(at(`screen:SCR-${id}`));
    expect(new Set(keys(l.disk)).size).toBe(l.disk.tasks.length);
  });

  it('a failing screen gets try 1, 2, a strong try 3, then a placeholder, and the build goes on', async () => {
    const l = live(newDisk(), { gate: (key) => key !== 'screen:SCR-003' });
    await play(l);
    expect(byKey(l.disk, 'screen:SCR-003').status).toBe('placeholder');
    expect(l.starts.filter((s) => s.key === 'screen:SCR-003').map((s) => s.job)).toEqual(['screen', 'fixer-try3']);
    expect(Math.max(...Object.values(byKey(l.disk, 'screen:SCR-003').tries))).toBe(3);
    expect(l.disk.build.status).toBe('finished');
    expect(l.conductor.snapshot().honest.placeholders).toHaveLength(1);
  });

  // Every 9th save by default, because one round is two builds. KILL_STEP=1 kills after every single save (some minutes).
  it('a kill after a save ends the same, and no task is done twice', async () => {
    const step = Number(process.env.KILL_STEP ?? 9);
    const whole = live(newDisk());
    await play(whole);
    const total = whole.saves();
    const wanted = keys(whole.disk);
    for (let n = 1; n <= total; n += step) {
      const disk = newDisk();
      const first = live(disk, {}, n);
      await play(first);
      const second = live(disk);
      await play(second);
      expect(disk.build.status, `killed after save ${n}`).toBe('finished');
      expect(keys(disk), `killed after save ${n}`).toEqual(wanted);
      const published = disk.publications.flatMap((p) => p.tasks);
      expect(new Set(published).size, `killed after save ${n}`).toBe(published.length);
      expect(disk.tasks.every((t) => t.status === 'done' && Object.keys(t.tries).length === 0), `killed after save ${n}`).toBe(true);
    }
  }, 900_000);

  it('a dead vendor pauses the build once and keeps every task', async () => {
    let down = true;
    const l = live(newDisk(), { worker: (spec) => (down && spec.task.phase === '4' ? 'provider' : null), settings: (s) => { s.outage.max_min = 0; } });
    await drive(l, l.conductor.start());
    await drive(l, l.conductor.act({ do: 'approve', what: 'examples' }));
    await drive(l, l.conductor.start());
    expect(l.disk.build.status).toBe('paused');
    expect(l.pauses()).toBe(1);
    down = false;
    await play(l);
    expect(l.disk.build.status).toBe('finished');
  });

  it('stays in phase 5 while no journey has a test, says which, and goes on once it is written', async () => {
    let cannot = true;
    const l = live(newDisk(), { gate: (key) => !(cannot && key.startsWith('journey:')) });
    await drive(l, l.conductor.start());
    await drive(l, l.conductor.act({ do: 'approve', what: 'examples' }));
    await drive(l, l.conductor.start());
    const open = () => l.disk.questions.filter((q) => q.answer === null);
    expect(l.disk.build).toMatchObject({ phase: '5', status: 'needs_user' });
    expect(open().map((q) => q.text)).toContain('No walk through your app was tried: no test was written for “Main”.');
    cannot = false;
    await drive(l, l.conductor.act({ do: 'answer', question: open().find((q) => q.task)!.id, text: 'Try again' }));
    await drive(l, l.conductor.start());
    expect(l.disk.build.phase).toBe('preview1');
    expect(open().map((q) => q.id)).toEqual(['preview1']); // the card of the check that failed is not left behind
  });

  it('a check that did not run never closes a phase', async () => {
    const l = live(newDisk(), { verify: () => 'did-not-run' });
    await drive(l, l.conductor.start());
    expect(l.disk.build).toMatchObject({ phase: '1', status: 'needs_user' });
    expect(l.disk.questions[0]!.options).toContain('Try again');
  });

  it('the budget pauses the build, and raising it lets it go on', async () => {
    const l = live(newDisk(), { cost: 10, settings: (s) => { s.budget.build = 40; s.budget.phase = 40; } });
    await drive(l, l.conductor.start());
    expect(l.disk.build).toMatchObject({ status: 'paused', paused_because: 'The budget is used up.' });
    expect((await l.conductor.act({ do: 'raise-budget', build: 100_000 })).ok).toBe(true);
    await play(l);
    expect(l.disk.build.status).toBe('finished');
  });

  it('pause, resume, stop and cancel act on running workers and keep copies and leases', async () => {
    const l = live(newDisk());
    const run = l.conductor.start();
    for (let i = 0; i < 4; i += 1) await l.clock.advance(1000);
    await drive(l, l.conductor.act({ do: 'pause' }));
    await drive(l, run);
    expect(l.disk.build.status).toBe('paused');
    expect(l.disk.tasks.every((t) => t.status !== 'running')).toBe(true);
    await drive(l, l.conductor.act({ do: 'resume' }));
    for (let i = 0; i < 4; i += 1) await l.clock.advance(1000);
    await drive(l, l.conductor.act({ do: 'stop' }));
    await drive(l, l.conductor.start());
    expect(l.disk.build.status).toBe('stopped');
    expect(l.disk.tasks.filter((t) => t.status === 'pending' && t.copy).every((t) => t.holds_lease)).toBe(true);
  });
});
