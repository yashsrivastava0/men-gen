/** Which tests a screen was let in with are still open. Seen in a practice build: a known one counted as passed, and kept the database tables out for ever. */
import { expect, it } from 'vitest';
import type { TaskRecord, VerificationRecord } from '../../../src/contracts/index.ts';
import { brokenJourneys, openTests } from '../../../src/core/index.ts';

const fail = (id: string) => ({ id, title: `${id} sends the call once`, message: 'failed' });
const screen = { id: 'tsk_1', title: 'Orders', screen: 'SCR-010', kind: 'screen', change: null, status: 'done', brief: { open_tests: { passed: 5, total: 7, failed: [fail('SCR-010.start'), fail('TC-05')], faults: [] } } } as unknown as TaskRecord;
const row = (item: string, check: string, verdict: string, at: string): VerificationRecord => ({ item, check, screen: 'SCR-010', verdict, unsteady: false, fingerprint: '', commit: 'c1', at }) as VerificationRecord;
const ids = (rows: VerificationRecord[]): string[] => openTests([screen], rows).flatMap((o) => o.failed.map((f) => f.id));

it('a pass of another test on the line a test is named after is no pass of this one', () => {
  expect(ids([row('SCR-010.start', 'SCR-010.start', 'fail', '1'), row('TC-05', 'TC-05', 'fail', '1'), row('SCR-010.start', 'TC-06', 'pass', '1')])).toEqual(['SCR-010.start', 'TC-05']);
});

it('one ID that stands for several tests is open until all of them pass in one run', () => {
  const first = [row('SCR-010.start', 'SCR-010.start', 'pass', '1'), row('SCR-010.cancel', 'TC-05', 'fail', '1'), row('SCR-010.start', 'TC-05', 'pass', '1')];
  expect(ids(first)).toEqual(['TC-05']);
  expect(ids([...first, row('SCR-010.cancel', 'TC-05', 'pass', '2'), row('SCR-010.start', 'TC-05', 'pass', '2')])).toEqual([]);
});

it('a later check of the whole app counts: there each row is named after its test', () => {
  const before = [row('SCR-010.start', 'SCR-010.start', 'fail', '1'), row('SCR-010.start', 'TC-05', 'pass', '1')];
  expect(ids([...before, row('SCR-010.start', 'whole-app', 'pass', '2')])).toEqual([]);
  expect(ids([...before, row('TC-05', 'whole-app', 'fail', '2'), row('TC-05', 'whole-app', 'pass', '3')])).toEqual(['SCR-010.start', 'TC-05']);
});

/** Seen in a practice build: "Build finished" named two screens, and not the journey that failed from the first check of the whole app on. */
it('a journey that failed when it was last walked is named, until it gets through', () => {
  const journeys = { 'FLW-001': { name: 'Order ahead' }, 'FLW-002': { name: 'Pack and watch' } };
  const walk = (item: string, verdict: string, commit: string) => ({ ...row(item, 'whole-app', verdict, commit), screen: null, commit }) as VerificationRecord;
  const first = [walk('FLW-001.t1', 'pass', 'c1'), walk('FLW-002', 'fail', 'c1'), walk('FLW-002', 'pass', 'c1')]; // two tests under one name
  expect(brokenJourneys(journeys, first)).toEqual(['The way “Pack and watch” through the app did not reach its end when it was last tried']);
  expect(brokenJourneys(journeys, [...first, walk('FLW-002', 'did-not-run', 'c2')])).toHaveLength(1);
  expect(brokenJourneys(journeys, [...first, walk('FLW-002', 'pass', 'c2'), walk('FLW-002', 'pass', 'c2')])).toEqual([]);
});
