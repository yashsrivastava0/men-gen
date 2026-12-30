import { describe, expect, it } from 'vitest';
import { activity, activityRow, byGroup, CHECK_WORDS, clampHeight, logLine, markOf, tileMark, troubles } from '../../../studio/src/lib/activity.ts';
import { fitScale, openWork, PHONE, readPicked, type ShownChange, versionLabel, whyNoApp } from '../../../studio/src/lib/preview.ts';

type Snapshot = Parameters<typeof whyNoApp>[0];
const snapshot = (build: Partial<Snapshot['build']>): Snapshot => ({ build: { status: 'running', phase: '4', paused_because: null, ...build } }) as Snapshot;

describe('why the phone is empty', () => {
  it('gives the reason of a stopped, failed or paused build', () => {
    expect(whyNoApp(snapshot({ status: 'stopped', paused_because: 'No money left.' }), null)).toMatchObject({ title: 'The build stopped before the app could run', detail: 'No money left.', tone: 'bad' });
    expect(whyNoApp(snapshot({ status: 'failed' }), null).tone).toBe('bad');
    expect(whyNoApp(snapshot({ status: 'paused', paused_because: 'You paused it.' }), null).detail).toBe('You paused it.');
    expect(whyNoApp(snapshot({ status: 'needs_user', paused_because: 'The plan is wrong.' }), null).detail).toBe('The plan is wrong.');
  });
  it('gives the blocker of the intake, else says the app comes with Set up', () => {
    const intake = { result: 'blocked', blockers: [{ id: 'x', level: 'block', verdict: 'fail', say: 'The book has no screens.' }] } as unknown as Parameters<typeof whyNoApp>[1];
    expect(whyNoApp(snapshot({ phase: '0', status: 'needs_user' }), intake).detail).toBe('The book has no screens.');
    expect(whyNoApp(snapshot({ phase: '1' }), null).detail).toContain('Set up');
    expect(whyNoApp(snapshot({ phase: '4' }), null).title).toBe('The preview is not running yet');
  });
});

describe('the phone', () => {
  it('fits the box by the tighter side and is never larger than life', () => {
    expect(fitScale(PHONE.width, PHONE.height / 2)).toBe(0.5);
    expect(fitScale(PHONE.width / 4, PHONE.height)).toBe(0.25);
    expect(fitScale(4000, 4000)).toBe(1);
    expect(fitScale(0, 500)).toBe(0);
    expect(versionLabel('v2')).toBe('Version v2');
    expect(versionLabel('v0')).toBe('Before the first version');
  });
  it('accepts a picked element only from our frame, its origin, a known screen and a short name', () => {
    const frame = {};
    const own = { frame, url: 'http://127.0.0.1:5000/app', screens: ['SCR-001'] };
    const data = { type: 'mde:picked', screen: 'SCR-001', element: 'title' };
    const origin = 'http://127.0.0.1:5000';
    expect(readPicked({ source: frame, origin, data }, own)).toEqual({ screen: 'SCR-001', element: 'title' });
    expect(readPicked({ source: {}, origin, data }, own)).toBeNull();
    expect(readPicked({ source: frame, origin: 'http://127.0.0.1:5001', data }, own)).toBeNull();
    expect(readPicked({ source: frame, origin, data: { ...data, screen: 'SCR-009' } }, own)).toBeNull();
    expect(readPicked({ source: frame, origin, data: { ...data, element: 'x'.repeat(201) } }, own)).toBeNull();
    expect(readPicked({ source: frame, origin, data: { ...data, type: 'other' } }, own)).toBeNull();
    expect(readPicked({ source: null, origin, data }, { ...own, frame: null })).toBeNull();
  });
  it('lists changes under way and looks nobody decided on', () => {
    const changes = [
      { id: 'a', status: 'building' }, { id: 'b', status: 'done', look: { decided: null } }, { id: 'c', status: 'done', look: { decided: 'kept' } }, { id: 'd', status: 'cancelled' },
    ] as unknown as ShownChange[];
    expect(openWork(changes).open.map((c) => c.id)).toEqual(['a']);
    expect(openWork(changes).looks.map((c) => c.id)).toEqual(['b']);
  });
});

describe('the build in plain words', () => {
  it('never shows "did not run" as passed', () => {
    expect(markOf('did-not-run')).toBe('skipped');
    for (const kind of ['gate', 'trial', 'decision', 'publish', 'check']) {
      const row = activityRow({ kind, result: 'did-not-run' });
      expect(row.mark).toBe('skipped');
      expect(row.title).not.toMatch(/passed/);
    }
    expect(CHECK_WORDS['not-run']).toEqual(['not run', 'skipped']);
    expect(CHECK_WORDS['stale']![1]).not.toBe('ok');
  });
  it('turns a row into words, with the task it is about', () => {
    expect(activityRow({ kind: 'publish', result: 'pass', version: 'v1', ts: 't' })).toMatchObject({ title: 'Published v1', mark: 'ok', time: 't' });
    expect(activityRow({ kind: 'gate', result: 'fail', task: 'tsk_1', checks: ['TS2339'] }, new Map([['tsk_1', 'Sign in']]))).toMatchObject({ title: 'Checks did not pass', detail: 'Sign in: TS2339' });
    expect(activityRow({ kind: 'decision', result: 'fail', what: 'skeleton', why: 'A ref is missing.' })).toMatchObject({ title: 'The empty screens could not be made', detail: 'A ref is missing.' });
    expect(activityRow({ kind: 'error', result: 'ok', message: 'boom' }).mark).toBe('bad');
  });
  it('keeps steps only, and says a repeat once with its count', () => {
    const same = { kind: 'decision', result: 'fail', what: 'skeleton', why: 'x' };
    const list = activity([{ ...same, ts: '1' }, { kind: 'model', result: 'ok', ts: '2' }, { ...same, ts: '3' }]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ count: 2, time: '3' });
  });
  it('lists failed and skipped steps newest first, and no passed one', () => {
    const list = troubles([
      { kind: 'trial', result: 'did-not-run', what: 'trial', ts: '3' },
      { kind: 'gate', result: 'fail', why: 'a', ts: '1' },
      { kind: 'gate', result: 'pass', ts: '2' },
      { kind: 'gate', result: 'fail', why: 'a', ts: '4' },
    ]);
    expect(list.map((r) => [r.mark, r.count])).toEqual([['bad', 2], ['skipped', 1]]);
  });
  it('writes a log line without the fields every line has', () => {
    expect(logLine({ ts: '2026-12-30T22:57:13.105Z', kind: 'gate', result: 'fail', build: 'bld', phase: '1', seq: 1, why: 'x' })).toEqual({ time: '22:57:13', kind: 'gate', result: 'fail', rest: '{"why":"x"}' });
  });
});

describe('panel and screens', () => {
  it('keeps the panel between 120px and 60% of the window', () => {
    expect(clampHeight(10, 1000)).toBe(120);
    expect(clampHeight(900, 1000)).toBe(600);
    expect(clampHeight(Infinity, 800)).toBe(480);
    expect(clampHeight(300, 100)).toBe(120);
  });
  it('marks and groups the screens', () => {
    expect(['done', 'waiting', 'placeholder', 'needs you', 'blocked', 'building', 'writing tests'].map(tileMark)).toEqual(['done', 'waiting', 'hole', 'you', 'blocked', 'working', 'working']);
    expect(byGroup([{ group: 'b', n: 1 }, { group: 'a', n: 2 }, { group: 'b', n: 3 }]).map(([g, t]) => [g, t.length])).toEqual([['b', 2], ['a', 1]]);
  });
});
