/** The report is for a person: no tool output, and nothing a later try already answered. Messages from the night's gym build. */
import { describe, expect, it } from 'vitest';
import type { FaultRecord, TaskRecord, VerificationRecord } from '../../../src/contracts/index.ts';
import { honestReport, reportText } from '../../../src/web/report.ts';

const fault = (screen: string | null, check: string, message: string, more: Partial<FaultRecord> = {}): FaultRecord =>
  ({ id: `flt_${check}`, key: '', group: '', screen, check, file: null, symbol: null, code: '', message, expected: null, got: null, book_lines: [], sorted_as: 'app', status: 'unfixed', attempts: 1, first_seen: '2027-01-01T01:00:00Z', last_seen: '2027-01-01T01:00:00Z', ...more });
const result = (item: string, check: string, verdict: 'pass' | 'fail', at: string): VerificationRecord => ({ item, check, screen: 'SCR-003', verdict, unsteady: false, fingerprint: 'f', commit: 'c', at });

const faults = [
  fault('SCR-003', 'TC-08', 'TC-08 SCR-003.book a lost answer is safe: TimeoutError: locator.act: Timeout 10000ms exceeded.'),
  fault('SCR-003', 'TC-05', 'TC-05 SCR-003.book sends bookClass once: TimeoutError: locator.act: Timeout 10000ms exceeded.'), // passes since
  fault('SCR-004', 'SCR-004.error', 'error proves_nothing: "SCR-004.error shows error when booking is not found" passes on a screen where every part is drawn and nothing works.', { status: 'open' }),
  fault('SCR-002', 'BK-stub', 'This is still a stub. Write it.', { file: 'frontend/screens/SCR-002/Screen.tsx' }), // SCR-002 is a placeholder
  fault(null, 'BK-stub', 'This is still a stub. Write it.', { file: 'shared/rules/gate.ts', attempts: 3 }),
];
const task = { id: 'tsk_1', screen: 'SCR-003', title: 'Class details', status: 'done', outcome: null, degraded: [
  'Member.sign_in_code: sign_in_cod: field.add: `field.type`: Invalid option: expected one of "id"|"text"',
  'HR-15: It took longer than 15 minutes. Go on with what exists for "HR-15" and name it in done.',
] } as unknown as TaskRecord;

const report = () => honestReport({
  conductor: { snapshot: () => ({ build: { name: 'gym', app_version: 'v1' }, tiles: [{ screen: 'SCR-002', title: 'Classes this week', state: 'placeholder' }, { screen: 'SCR-003', title: 'Class details', state: 'done' }], honest: { not_run: 0, placeholders: [], degraded: ['raw'], never_on_a_phone: true, stand_in: false, gaps: [], unproven: ['Class details'] }, questions: [] }) } as never,
  state: { verifications: () => [result('SCR-003.book', 'TC-05', 'pass', '2027-01-01T02:00:00Z'), result('SCR-003.book', 'TC-08', 'fail', '2027-01-01T02:00:00Z')], findings: () => [], faults: () => faults, tasks: () => [task], ledger: { spent: () => 1 } } as never,
  config: { live: true, settings: { tests: { min_pass_share: null } } } as never,
});

describe('the report a person reads', () => {
  it('says what is still wrong in plain words, and leaves out what is answered', () => {
    expect(report().faults.map((f) => [f.screen, f.message])).toEqual([
      ['SCR-003', 'SCR-003.book a lost answer is safe: what the test looked for did not appear in time'],
      ['SCR-004', 'SCR-004.error shows error when booking is not found: its test would pass even if nothing worked, so it proves nothing'],
      [null, 'shared/rules/gate.ts was never written'],
    ]);
  });
  it('says first what no test proves', () => {
    expect(reportText(report()).split('\n')[1]).toBe('Not proven by tests: Class details');
  });
  it('says what a screen was built without, never what a worker was told', () => {
    expect(report().screens.degraded).toEqual([
      'Class details: built without a shared change it asked for, "Member.sign_in_code" (it was refused)',
      'Class details: built without a shared change it asked for, "HR-15" (not ready in 15 minutes)',
    ]);
    expect(reportText(report())).not.toMatch(/TimeoutError|locator\.|field\.add|name it in done|\(1 tries\)/);
  });
});
