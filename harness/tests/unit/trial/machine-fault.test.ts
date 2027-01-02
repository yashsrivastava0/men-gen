import { describe, expect, it } from 'vitest';
import { readReport, summarise } from '../../../src/trial/report.ts';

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
});
