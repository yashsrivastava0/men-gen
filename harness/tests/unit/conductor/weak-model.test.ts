/** What a weak model does wrong may cost its own piece of the app, never the whole build, and is always said in the honest list. */
import { mkdtemp, readFile, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Parts } from '../../../src/conductor/parts.ts';
import { shortenTests, withoutTests } from '../../../src/conductor/shorten-tests.ts';
import type { FaultRecord, TaskRecord, VerificationRecord } from '../../../src/contracts/index.ts';
import { live, newDisk, play, type Script } from './pretend.ts';

async function build(script: Script) {
  const l = live(newDisk(), script);
  await play(l);
  return l;
}

describe('a build with a weak model', () => {
  it('goes on without the tests their writer cannot get right, as a failed task that the honest list names', async () => {
    const l = await build({ gate: (key) => !key.startsWith('tests:SCR-002') });
    expect(l.disk.build.status).toBe('finished');
    expect(l.disk.tasks.filter((t) => t.brief.key === 'tests:SCR-002').map((t) => t.status)).toEqual(['failed']);
    expect(l.disk.tasks.find((t) => t.brief.key === 'screen:SCR-002')!.status).toBe('done');
    expect(l.conductor.snapshot().honest.gaps).toContain('No written tests for Screen SCR-002: only the checks made by code looked at it');
  });

  it('goes on when a reviewer never answers, after asking once more, and says nobody looked', async () => {
    const l = await build({ worker: (spec) => (spec.task.role === 'reviewer' ? 'stalled' : null) });
    expect(l.disk.build.status).toBe('finished');
    const reviews = l.disk.tasks.filter((t) => t.kind === 'review');
    expect(reviews.every((t) => t.status === 'failed' && t.attempt === 2)).toBe(true);
    expect(l.conductor.snapshot().honest.gaps.filter((g) => g.startsWith('Nobody reviewed the look'))).toHaveLength(reviews.length);
  });

  it('asks the strong model once before it believes that a screen cannot be built', async () => {
    const l = await build({ worker: (spec, key) => (key === 'screen:SCR-002' && spec.job !== 'fixer-try3' ? 'cannot' : null) });
    expect(l.disk.tasks.find((t) => t.brief.key === 'screen:SCR-002')!.status).toBe('done');
    expect(l.starts.filter((s) => s.key === 'screen:SCR-002').map((s) => s.job)).toEqual(['screen', 'fixer-try3']);
    expect(l.disk.questions.filter((q) => q.task)).toEqual([]);
  });

  it('starts a new conversation over the same files when one of them breaks the builder, and not for ever', async () => {
    let n = 0;
    const once = await build({ worker: (_, key) => (key === 'screen:SCR-002' && (n += 1) === 1 ? 'harness_fault' : null) });
    expect(once.disk.tasks.filter((t) => t.brief.key === 'screen:SCR-002').map((t) => [t.status, t.restarts])).toEqual([['done', 1]]);
  });
});

const TWO = `import { test, expect } from '../kit';

// the fee
test('SCR-1.t1 pays', async () => { expect(1).toBe(2); });

test('SCR-1.t10 lists', async () => { expect(1).toBe(1); });
`;

describe('the last try of a test writer', () => {
  it('takes out the tests of the refused lines and no other', () => {
    const cut = withoutTests('a.spec.ts', TWO, ['SCR-1.t1']);
    expect(cut.left).toEqual(['SCR-1.t1']);
    expect(cut.text).not.toContain('pays');
    expect(cut.text).toContain("test('SCR-1.t10 lists'");
    expect(withoutTests('a.spec.ts', TWO, ['SCR-1.t3'])).toEqual({ text: TWO, left: [] });
    expect(withoutTests('a.spec.ts', TWO, ['SCR-1.t1', 'SCR-1.t10']).text).toBeNull();
  });

  const given = async (check: string, brief: Record<string, unknown> = {}) => {
    const copy = await mkdtemp(join(tmpdir(), 'shorten-'));
    const path = 'tests/SCR-1/screen.spec.ts';
    await mkdir(dirname(join(copy, path)), { recursive: true });
    await writeFile(join(copy, path), TWO);
    let task = { id: 't', kind: 'tests', role: 'test-writer', screen: 'SCR-1', change: null, copy, base_commit: 'c', tries: { f: 3 }, brief, files: [{ path, action: 'write', sha256: 'old' }] } as unknown as TaskRecord;
    const faults = [{ id: 'f', status: 'open', check, symbol: null, book_lines: [], file: path, last_seen: '2' }] as unknown as FaultRecord[];
    const seen: VerificationRecord[] = [];
    const p = {
      d: {
        state: { task: () => task, faults: () => faults, saveFault: async (f: FaultRecord) => void faults.splice(0, 1, f), addVerifications: async (v: VerificationRecord[]) => void seen.push(...v), log: () => {}, publications: () => [] },
        workspace: { showFile: async () => null }, paths: { live: '' },
      },
      tasks: { now: () => 'now', patch: async (_: string, c: Partial<TaskRecord>, b?: object) => (task = { ...task, ...c, brief: { ...task.brief, ...b } }) },
    } as unknown as Parts;
    return { p, copy, path, task: () => task, seen, faults };
  };

  it('sends the rest to the gate and records what was left out as not run, never as passed', async () => {
    const g = await given('SCR-1.t1');
    expect(await shortenTests(g.p, 't')).toBe(true);
    expect(g.task()).toMatchObject({ status: 'publishing', brief: { left_out: ['SCR-1.t1'] } });
    expect(await readFile(join(g.copy, g.path), 'utf8')).not.toContain('pays');
    expect(g.seen.map((v) => [v.item, v.verdict])).toEqual([['SCR-1.t1', 'did-not-run']]);
    expect(g.faults[0]!.status).toBe('dropped');
  });

  it('fails when no test would be left, when it was shortened before, and in a dispute', async () => {
    for (const g of [await given('TL'), await given('SCR-1.t1', { left_out: ['x'] }), await given('SCR-1.t1', { dispute: 'why' })]) {
      expect(await shortenTests(g.p, 't')).toBe(false);
      expect(g.faults[0]!.status).toBe('open');
    }
  });
});
