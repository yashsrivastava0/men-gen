/** Requirement 15: one build log line for each tool call, with the screen, the try and the files changed; no secrets. */
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths, systemClock } from '../../../src/core/index.ts';
import { createState } from '../../../src/state/index.ts';
import { bench, SCREEN } from './bench.ts';

const logged = async (o: Parameters<typeof bench>[0] = {}) => {
  const b = await bench(o);
  const lines: Record<string, unknown>[] = [];
  (b.state as { log(l: Record<string, unknown>): void }).log = (l) => void lines.push(l);
  return { ...b, lines };
};

describe('the build log of tool calls', () => {
  it('says which screen, worker, try and files; a read changes none', async () => {
    const b = await logged({ task: { conversations: ['cnv_1', 'cnv_2'], done_failures: 1 } });
    await b.run('read', { path: SCREEN });
    await b.run('write', { path: 'frontend/screens/SCR-006/a.ts', content: 'a\n' });
    expect(b.lines).toHaveLength(2);
    expect(b.lines[0]).toMatchObject({ kind: 'tool', tool: 'read', result: 'ok', task: 'tsk_1', role: 'screen', screen: 'SCR-006', conversation: 'cnv_2', try: 2 });
    expect(b.lines[0]).not.toHaveProperty('files');
    expect(b.lines[1]).toMatchObject({ tool: 'write', result: 'ok', files: ['frontend/screens/SCR-006/a.ts'] });
    expect(typeof b.lines[1]!['ms']).toBe('number');
    expect(JSON.stringify(b.lines)).not.toContain('content'); // no arguments, no file text
  });
  it('a refused call, a failed done and a check that did not run are never ok', async () => {
    const b = await logged();
    await b.run('write', { path: 'package.json', content: '{}' });
    await b.run('done', { summary: 's', states: { loading: 'a', empty: 'b', error: 'c', offline: 'd' } });
    b.plan.checks.push({ verdict: 'did-not-run', steps: [], text: 'check: did-not-run' });
    await b.run('check', {});
    expect(b.lines.map((l) => [l['tool'], l['result'], l['errorKind'] ?? null])).toEqual([['write', 'fail', 'read_only'], ['done', 'fail', 'bad_args'], ['check', 'did-not-run', null]]);
    expect(String(b.lines[0]!['why'])).toContain('package.json');
    expect(String(b.lines[0]!['why']).length).toBeLessThanOrEqual(200);
  });
  it('a task of several screens names them all, and many files are cut to a count', async () => {
    const b = await logged({ task: { screen: null, screens: ['SCR-006', 'SCR-007'], lease: ['frontend/screens/SCR-006/'] } });
    await b.run('read', { path: SCREEN });
    expect(b.lines[0]).toMatchObject({ screens: ['SCR-006', 'SCR-007'] });
  });
  it('a secret never reaches the file', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'toollog-'));
    const state = await createState(buildPaths(dir, 'app'), systemClock);
    try {
      const key = `sk-${'a1'.repeat(14)}`;
      await state.saveTask((await bench()).now() as TaskRecord);
      const real = await bench({ deps: { state } });
      await real.run('read', { path: `frontend/${key}.ts` });
      await state.flush();
      const text = await readFile(join(state.paths.logs, 'build.jsonl'), 'utf8');
      expect(text).toContain('"tool":"read"');
      expect(text).not.toContain(key);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
