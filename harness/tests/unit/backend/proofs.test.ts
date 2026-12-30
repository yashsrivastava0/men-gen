/** How a test run becomes a proof: only a run where everything ran and passed is a pass (design 3.9). */
import { expect, it } from 'vitest';
import { judge } from '../../../src/backend/proofs.ts';

const run = (statuses: string[], name = '/app/tests/calls/a.test.ts') => ({ testResults: [{ name, assertionResults: statuses.map((status, i) => ({ fullName: `case ${i}`, status, failureMessages: ['expected yes'] })) }] });
const of = (report: object, code = 0, started: string[] | null = null) => judge(report as never, code, '/app', started);

it('passes only when every case ran and passed', () => {
  expect(of(run(['passed', 'passed']))).toMatchObject({ verdict: 'pass', tests: 2 });
  expect(of(run(['passed', 'failed']), 1)).toMatchObject({ verdict: 'fail', tests: 1 });
  expect(of(run(['passed', 'skipped']))).toMatchObject({ verdict: 'did-not-run' });
  expect(of(run([]))).toMatchObject({ verdict: 'did-not-run' });
  expect(of({}).verdict).toBe('did-not-run');
});
it('a file that cannot be loaded and a run that ends badly are failures', () => {
  expect(of({ testResults: [{ name: '/app/tests/calls/a.test.ts', message: 'no such module', assertionResults: [] }] }, 1).verdict).toBe('fail');
  expect(of(run(['passed']), 1).verdict).toBe('fail');
});
it('a call test that never started the app on the database proves nothing about it', () => {
  expect(of(run(['passed']), 0, ['/app/tests/calls/a.test.ts']).verdict).toBe('pass');
  expect(of(run(['passed']), 0, [''])).toMatchObject({ verdict: 'did-not-run', say: 'tests/calls/a.test.ts did not start the app on the database.' });
});
