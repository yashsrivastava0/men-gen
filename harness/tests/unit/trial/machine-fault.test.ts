import { describe, expect, it } from 'vitest';
import { readReport, summarise } from '../../../src/trial/report.ts';
import { configText, limitFor } from '../../../src/trial/test-config.ts';

const one = (message: string) => summarise(readReport({ suites: [{ title: 'a', file: 'a.spec.ts', specs: [{ title: 'SCR-001.test.1 opens', tests: [{ status: 'unexpected', results: [{ status: 'failed', error: { message } }] }] }] }] }, [], []).results, []).verdict;

describe('a fault of the machine', () => {
  it('a browser closed on us is did-not-run, never a failed test that costs a try', () => {
    expect(one('Error: page.evaluate: Target page, context or browser has been closed')).toBe('did-not-run');
    expect(one('Error: page.evaluate: Browser closed')).toBe('did-not-run');
    expect(one('Error: expect(locator).toBeVisible() failed')).toBe('fail');
  });
  it('a test server that cannot save its data is did-not-run: no screen is repaired for it', () => {
    const load = (say: string) => `Error: error test_switch: POST /__test/load answered 422: {"ok":false,"code":"bad_request","say":"${say}"}`;
    expect(one(load("ENOENT: no such file or directory, open '/x/trial/verify/store.tmp'"))).toBe('did-not-run');
    expect(one(load('ENOSPC: no space left on device, write /x/trial/verify/store.tmp'))).toBe('did-not-run');
    expect(one(load('the user USR-9 is not in the data'))).toBe('fail');
  });
  it('a first try that the machine broke and a second that passes is a pass; the same with a fault of the app is unsteady', () => {
    const flaky = (message: string) => readReport({ suites: [{ title: 'a', file: 'a.spec.ts', specs: [{ title: 'SCR-001.test.1 opens', tests: [{ status: 'flaky', results: [{ status: 'failed', error: { message } }, { status: 'passed' }] }] }] }] }, [], []).results.map((r) => [r.verdict, r.unsteady]);
    expect(flaky('Error: page.evaluate: Browser closed')).toEqual([['pass', false]]);
    expect(flaky('Error: expect(locator).toBeVisible() failed')).toEqual([['fail', true]]);
  });
  it('the time limit of a run grows with its tests: an app of 40 screens is not cut off half way', () => {
    expect([limitFor(0), limitFor(300)]).toEqual([1_500_000, 1_500_000]);
    expect(limitFor(820)).toBe(4_100_000); // half of the tests of 40 screens: about 20 minutes on a machine with 4 cores
    const text = configText({ files: [], moving: new Set(), report: 'r', out: 'o', only: [], retries: 0, quick: false, endpoint: 'ws://x', urls: ['http://x'], waits: null, limitMs: limitFor(820) });
    expect(text).toContain('globalTimeout: 4040000'); // the runner ends first, so that its report is written
  });
});
