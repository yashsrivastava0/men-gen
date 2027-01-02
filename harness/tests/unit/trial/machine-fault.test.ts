import { describe, expect, it } from 'vitest';
import { readReport, summarise } from '../../../src/trial/report.ts';

const one = (message: string) => summarise(readReport({ suites: [{ title: 'a', file: 'a.spec.ts', specs: [{ title: 'SCR-001.test.1 opens', tests: [{ status: 'unexpected', results: [{ status: 'failed', error: { message } }] }] }] }] }, [], []).results, []).verdict;

describe('a fault of the machine', () => {
  it('a browser closed on us is did-not-run, never a failed test that costs a try', () => {
    expect(one('Error: page.evaluate: Target page, context or browser has been closed')).toBe('did-not-run');
    expect(one('Error: page.evaluate: Browser closed')).toBe('did-not-run');
    expect(one('Error: expect(locator).toBeVisible() failed')).toBe('fail');
  });
});
