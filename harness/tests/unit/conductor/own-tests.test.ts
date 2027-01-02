/** A screen that works is never thrown away for a few of its own tests, and what still fails is said everywhere. */
import { describe, expect, it } from 'vitest';
import type { OwnTests } from '../../../src/contracts/index.ts';
import { nextYes } from '../../../src/cli/drive.ts';
import { statusLines } from '../../../src/cli/commands/status.ts';
import { live, newDisk, play, type Script } from './pretend.ts';

const KEY = 'screen:SCR-002';
const WORDS = 'The test looks for the order in the demo data.';
const of = (passed: number, total: number): OwnTests => ({
  passed, total, failed: Array.from({ length: total - passed }, (_, i) => ({ id: `SCR-002.test.${i + 1}`, title: `SCR-002.test.${i + 1} saves the order`, message: 'nothing was saved', expected: 'Placed', got: 'Ready' })),
});
async function build(script: Script) {
  const logged: Record<string, unknown>[] = [];
  const l = live(newDisk(), { log: (line) => void logged.push(line), says: WORDS, ...script });
  await play(l);
  const tasks = l.disk.tasks.filter((t) => t.screen === 'SCR-002' && t.kind === 'screen');
  return { l, logged, tasks, task: tasks.at(-1)!, jobs: l.starts.filter((s) => s.key.startsWith(KEY)).map((s) => s.job), judges: l.disk.tasks.filter((t) => t.brief.dispute) };
}

describe('the failing tests of a screen that opens', () => {
  it('go to the judge when the worker says it cannot; a changed test is run again over the same files, without a model', async () => {
    let first = true;
    const b = await build({
      judge: 'changes',
      // it gives up at once after its first `done` failed
      worker: (_, key) => { if (key !== KEY || b0.seen < 1) return null; return first ? ((first = false), 'cannot') : null; },
      own: ({ key, times }) => { if (key !== KEY) return null; b0.seen = times; return times === 1 ? of(33, 34) : of(34, 34); },
    });
    expect(b.task).toMatchObject({ status: 'done' });
    expect(b.task.brief.open_tests).toBeUndefined();
    expect(b.judges).toHaveLength(1);
    expect(b.jobs).toEqual(['screen']); // no second conversation
    const [asked] = b.l.disk.requests;
    expect(asked).toMatchObject({ area: 'dispute', status: 'answered', items: [{ kind: 'test_wrong', why: WORDS, book_ref: 'SCR-002.test.1', detail: { expected: 'Placed', got: 'Ready' } }] });
    expect(b.l.disk.questions.filter((q) => q.task)).toEqual([]);
  });

  it('work the gate never saw goes there before anybody is asked', async () => {
    const b = await build({ worker: (spec, key) => (key === KEY && spec.task.files.length ? 'cannot' : null), own: ({ key, times }) => (key === KEY ? of(times === 1 ? 33 : 34, 34) : null), judge: 'changes' });
    expect([b.task.status, b.jobs]).toEqual(['done', ['screen']]);
  });

  it('when the judge lets them stand, one last strong try hears the answer; then the real screen goes in and the tests stay open', async () => {
    const b = await build({ own: ({ key }) => (key.startsWith(KEY) || key.startsWith('open-tests:') ? of(33, 34) : null), judge: 'stands' });
    expect(b.l.disk.build.status).toBe('finished');
    expect(b.tasks).toHaveLength(1);
    expect(b.task).toMatchObject({ status: 'done', brief: { as_is: true, open_tests: { passed: 33, total: 34 } } });
    expect(b.task.brief.answers_given).toEqual([expect.stringContaining('The test stands')]);
    expect([b.judges.length, b.jobs]).toEqual([1, ['screen', 'fixer-try3', 'fixer-try3']]);
    expect(b.l.disk.questions.filter((q) => q.task)).toEqual([]);

    // said in plain words, and never counted as passed
    const s = b.l.conductor.snapshot();
    const words = 'Screen SCR-002 works, but 1 of its 34 tests fails: “SCR-002.test.1 saves the order” (expected Placed, got Ready)';
    expect(s.honest.failing).toEqual([words]);
    expect(statusLines(s)).toContain(`Not right yet: ${words}`);
    expect(b.l.disk.verifications.findLast((v) => v.check === 'SCR-002.test.1')!.verdict).toBe('fail');

    // taken up once more, by the strong model, after the screens stand
    const fix = b.l.disk.tasks.filter((t) => t.brief.key === 'open-tests:SCR-002');
    expect(fix.map((t) => [t.phase, t.brief.strong])).toEqual([['5', true]]);
    expect(b.l.starts.filter((x) => x.key === 'open-tests:SCR-002')[0]!.job).toBe('fixer-try3');
    expect(b.l.disk.faults.filter((f) => f.screen === 'SCR-002').every((f) => f.status !== 'open')).toBe(true);
  });

  it('the repair of phase 5 takes them off the list', async () => {
    const b = await build({ own: ({ key }) => (key === KEY ? of(33, 34) : key.startsWith('open-tests:') ? of(34, 34) : null), judge: 'stands' });
    expect(b.l.conductor.snapshot().honest.failing).toEqual([]);
    expect(b.l.disk.faults.filter((f) => f.status !== 'fixed' && f.screen === 'SCR-002')).toEqual([]);
  });

  it('the best try goes in, not the newest', async () => {
    const files: (string | null)[] = [];
    const b = await build({ own: ({ key, times, task }) => { if (key !== KEY) return null; files.push(task.files[0]!.sha256); return of(times === 1 ? 33 : 20, 34); }, judge: 'stands' });
    expect([b.task.status, files.at(-1)]).toEqual(['done', files[0]]);
    expect(b.logged.filter((x) => x['what'] === 'an earlier try passed more tests and is taken back').length).toBeGreaterThan(0);
  });

  it('half or fewer is no working screen: a person is asked, "Try again" first, and only then a placeholder', async () => {
    const b = await build({ own: ({ key }) => (key.startsWith(KEY) ? of(17, 34) : null), judge: 'stands', settings: (s) => { s.repair.placeholders_max = 9; } });
    const q = b.l.disk.questions.find((x) => x.task === b.tasks[0]!.id)!;
    expect(q.text).toContain('only 17 of its 34 tests pass');
    expect(q.options[0]).toBe('Try again');
    expect(b.tasks.every((t) => t.status !== 'done')).toBe(true);
  }, 30_000);
});
const b0 = { seen: 0 };

describe('a placeholder', () => {
  it('"--answers yes" tries again once, then leaves it', () => {
    const s = { build: { phase: '4' }, tasks: [{ id: 't1', title: 'Pickup' }], questions: [{ id: 'task:t1', task: 't1', text: '', options: ['Try again', 'Leave a placeholder', 'Stop'], answer: null }] } as never;
    expect(nextYes(s)).toMatchObject({ text: 'Try again' });
    expect(nextYes(s, new Set(), new Map([['task Pickup', 1]]))).toMatchObject({ text: 'Leave a placeholder' });
  });

  it('is tried once more when a screen it leads to has been published since', async () => {
    // SCR-008 needs its third try, so it is there after the placeholder
    const late = { n: 0 };
    const never: Script = { gate: (key) => key.split('~')[0] !== KEY && !(key === 'screen:SCR-008' && (late.n += 1) < 3) };
    const plain = live(newDisk(), never);
    await play(plain);
    expect(plain.disk.tasks.filter((t) => String(t.brief.key).startsWith(KEY))).toHaveLength(1);
    late.n = 0;
    const l = live(newDisk(), { ...never, leads: { 'SCR-002': 'SCR-008' } });
    await play(l);
    const tries = l.disk.tasks.filter((t) => String(t.brief.key).startsWith(KEY));
    expect(tries.map((t) => [t.brief.key, t.status, t.brief.neighbour])).toEqual([[KEY, 'placeholder', undefined], [`${KEY}~2`, 'placeholder', 'SCR-008']]);
    expect(l.disk.build.status).toBe('finished');
  }, 30_000);
});
