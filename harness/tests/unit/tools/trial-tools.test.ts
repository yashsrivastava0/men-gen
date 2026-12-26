import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bench } from './bench.ts';

const FILE = { path: 'frontend/screens/SCR-006/a.ts', content: 'a\n' };

describe('try, tap, logs (design 5.3)', () => {
  it('try is not run while a written file does not parse', async () => {
    let runs = 0;
    const trials = { try: async () => { runs += 1; return { verdict: 'pass', run: null, text: '7 passed' }; } };
    const problems = [{ line: 3, message: 'a bracket is missing' }];
    const b = await bench({ role: { tools: ['write', 'try'] }, deps: { trials, checks: { quick: async () => problems } } });
    await b.run('write', FILE);
    expect((await b.run('try', {})).text).toContain('try: did-not-run. frontend/screens/SCR-006/a.ts line 3: a bracket is missing');
    problems.pop();
    expect((await b.run('try', {})).text).toBe('try: pass\n7 passed');
    expect(runs).toBe(1);
  });
  it('tests come from live, and inside a change from the change copy', async () => {
    const from: string[] = [];
    const trials = { try: async (o: { testsDir: string }) => { from.push(o.testsDir); return { verdict: 'pass', run: null, text: 'try: pass' }; } };
    const b = await bench({ role: { tools: ['try'] }, deps: { trials } });
    await b.run('try', {});
    Object.assign(b.state, { changes: () => [{ id: 'chg_1', task: 'tsk_1' }] });
    b.set({ change: 'chg_1' });
    await b.run('try', {});
    expect(from).toEqual([join(b.root, 'live'), b.copy]);
  });
  it('tap says what it needs, hides ports, and never turns a failure into a pass', async () => {
    const trials = { tap: async () => ({ ok: false, text: 'nothing changed at http://localhost:4123/order' }) };
    const b = await bench({ role: { name: 'fixer', tools: ['tap'] }, deps: { trials } });
    expect((await b.run('tap', { action: 'press' })).error).toBe('bad_args');
    expect((await b.run('tap', { action: 'swipe' })).error).toBe('bad_args');
    expect((await b.run('tap', { action: 'fly' })).error).toBe('bad_args');
    expect((await b.run('tap', { action: 'press', id: 'SCR-006:pay' })).text).toBe('tap: press failed\nnothing changed at http://localhost/order');
  });
  it('logs asks for at most 100 lines and hides keys and machine paths', async () => {
    const asked: number[] = [];
    const b = await bench({ role: { name: 'fixer', tools: ['logs'] }, deps: { trials: { logs: async (_t: unknown, o: { lines: number }) => { asked.push(o.lines); return `at ${b.copy}/shared/a.ts sk-${'a1'.repeat(12)}`; } } } });
    await mkdir(b.copy, { recursive: true });
    expect((await b.run('logs', { source: 'server', lines: 5000 })).text).toBe('at shared/a.ts [hidden key]');
    expect(asked).toEqual([100]);
  });
});
