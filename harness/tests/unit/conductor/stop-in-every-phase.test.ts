/** Ctrl+C once, twice, or a hard end in the middle of every phase, then `resume` in a new process: nothing lost, nothing done or held twice. */
import { describe, expect, it } from 'vitest';
import { drive, live, newDisk, play, type Disk, type Life } from './pretend.ts';

const AT_WORK = new Set(['running', 'waiting', 'publishing']);
const keys = (d: Disk): string[] => [...new Set(d.tasks.filter((t) => t.status === 'done').map((t) => String(t.brief.key)))].sort();

/** Plays on until somebody works in this phase. */
async function until(l: Life, phase: string): Promise<boolean> {
  for (let i = 0; i < 4000; i += 1) {
    const b = l.disk.build;
    if (b.status === 'finished') return false;
    if (b.phase === phase && l.disk.tasks.some((t) => t.status === 'running')) return true;
    const q = l.disk.questions.find((x) => x.answer === null);
    if (b.status === 'needs_user' && q) void l.conductor.act({ do: 'answer', question: q.id, text: q.options[0]! }).then(() => l.conductor.start());
    for (let k = 0; k < 4; k += 1) await new Promise((r) => setImmediate(r));
    if (i % 20 === 19) await new Promise((r) => setTimeout(r, 5)); // stand-ins and the skeleton are real files
    await l.clock.advance(500);
  }
  throw new Error(`never came to phase ${phase}: ${l.disk.build.phase} ${l.disk.build.status}`);
}

describe('a build that is ended in the middle of a phase', () => {
  for (const phase of ['2a', '2b', '3', '4', '5', '7']) {
    it.each(['pause', 'cut', 'stop', 'twice', 'kill'] as const)(`phase ${phase}: %s, then resume`, async (how) => {
      const whole = live(newDisk());
      await play(whole);
      const disk = newDisk();
      const first = live(disk);
      const run = first.conductor.start();
      run.catch(() => {});
      expect(await until(first, phase), 'somebody works in this phase').toBe(true);
      expect(disk.build.paused_because, 'an answered question is no reason any more').toBeNull();
      if (how === 'kill') first.die();
      else if (how === 'cut') { // Ctrl+C once: what workers do is waited for, the checks that code makes are not
        await drive(first, first.conductor.act({ do: 'pause' }));
        let over = false;
        void first.conductor.start().then(() => { over = true; });
        for (let i = 0; i < 4000 && !over && !first.conductor.onlyChecks(); i += 1) { await new Promise((r) => setImmediate(r)); await first.clock.advance(500); }
        expect(over || first.conductor.onlyChecks()).toBe(true);
        expect(disk.build.status).toBe('paused');
        first.die();
      }
      else if (how === 'twice') { // Ctrl+C twice: the command ends as soon as the stop is said, not when it is done
        await drive(first, first.conductor.act({ do: 'pause' }));
        await drive(first, first.conductor.act({ do: 'stop' }));
        disk.build.status = 'stopping';
        first.die();
      } else {
        await drive(first, first.conductor.act({ do: how }));
        await drive(first, first.conductor.start());
        expect(disk.build.status).toBe(how === 'stop' ? 'stopped' : 'paused');
        expect(disk.tasks.filter((t) => AT_WORK.has(t.status)).map((t) => t.title)).toEqual([]);
        expect(disk.tasks.filter((t) => t.holds_lease && t.status !== 'pending').map((t) => t.title)).toEqual([]);
        first.die(); // the command has ended
      }
      const before = structuredClone(disk.publications);
      const second = live(disk);
      await second.conductor.act({ do: 'resume' });
      await play(second);
      expect(disk.build.status).toBe('finished');
      expect(keys(disk)).toEqual(keys(whole.disk));
      expect(disk.publications.slice(0, before.length)).toEqual(before);
      const published = disk.publications.flatMap((p) => p.tasks);
      expect(new Set(published).size).toBe(published.length);
      // who was published before is not asked to work again: no money is spent twice
      const again = second.starts.map((s) => s.key).filter((key) => before.some((p) => p.tasks.some((id) => disk.tasks.find((t) => t.id === id)?.brief.key === key)));
      expect(again).toEqual([]);
      expect([...first.overlaps, ...second.overlaps]).toEqual([]);
    }, 120_000);
  }
});
