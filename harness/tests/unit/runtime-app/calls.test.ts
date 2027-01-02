import { describe, expect, it } from 'vitest';
import { call, calls, fake, flush } from './fake';

const NONE = { ok: false, code: '', value: null };
describe('calls that never throw (design 3.2)', () => {
  it('rule 1: an unknown code, a wrong answer and a bug in the client are "failed"', async () => {
    const { rt, sent } = fake();
    const a = rt.caller.send('add', { title: 'x' }); await flush(); await sent[0]!.answer({ code: 'surprise' });
    expect(await a).toMatchObject({ ok: false, code: 'failed' });
    const b = rt.caller.send('add', { title: 'x' }); await flush(); await sent[1]!.answer({ value: { wrong: 1 } });
    expect(await b).toMatchObject({ ok: false, code: 'failed' });
    expect(await rt.caller.send('nothing_like_this')).toMatchObject({ ok: false, code: 'failed' });
    expect(await rt.caller.send('add', { n: 1n })).toMatchObject({ ok: false, code: 'failed' });
  });

  it('a call the runtime asks by itself may be refused for a role; the same answer to a screen is an error in the log', async () => {
    const { rt, sent, logged } = fake();
    const levels = async (by: 'runtime' | 'refresh'): Promise<string> => {
      const at = logged.length;
      const asked = rt.caller.send('list', {}, { by }); await flush(); await sent.at(-1)!.answer({ code: 'not_allowed' });
      expect(await asked).toMatchObject({ ok: false, code: 'failed' });
      await rt.log.flush();
      return logged.slice(at).join('');
    };
    expect(await levels('runtime')).not.toContain('"level":"error"');
    expect(await levels('refresh')).toContain('unknown code');
  });
  it('a named code comes back as it is, with its value', async () => {
    const { rt, sent } = fake();
    const a = rt.caller.send('add', {}); await flush(); await sent[0]!.answer({ code: 'full', value: { most: 3 } });
    expect(await a).toEqual({ ok: false, code: 'full', value: { most: 3 } });
  });
  it('rules 2 and 3: too late is no answer, and the late answer is ignored', async () => {
    const { rt, sent } = fake();
    const a = rt.caller.send('enter', {}); await flush();
    await rt.clock.advance(9_999); let over = false; void a.then(() => { over = true; }); await flush();
    expect(over).toBe(false);
    await rt.clock.advance(1);
    expect(await a).toEqual(NONE);
    await sent[0]!.answer({ value: { user_id: 'late' }, now: '2030-01-01T00:00:00Z', data: 'other' });
    expect(rt.session.user()).toBeNull();
    expect(rt.clock.serverNow()).toBe('2027-04-20T08:00:10Z');
  });
  it('rule 2: a page that is not our envelope is no answer', async () => {
    const { rt, sent } = fake();
    const a = rt.caller.send('add', {}); await flush(); await sent[0]!.answer({ raw: '<html>502</html>' });
    expect(await a).toEqual(NONE);
  });
  it('rule 4: a lost write is sent once, a lost read twice, a read out of time once', async () => {
    const { rt, sent } = fake();
    const w = rt.caller.send('add', {}); await flush(); await sent[0]!.lose(); expect(await w).toEqual(NONE); expect(sent).toHaveLength(1);
    const r = rt.caller.send('list', {}); await flush(); await sent[1]!.lose(); await sent[2]!.answer({ value: { n: 1 } });
    expect(await r).toEqual({ ok: true, value: { n: 1 } });
    const t = rt.caller.send('list', {}); await flush(); await rt.clock.advance(10_000); expect(await t).toEqual(NONE); expect(sent).toHaveLength(4);
  });
  it('rule 5: a write made offline is not kept and not sent later', async () => {
    const { rt, sent } = fake();
    rt.internet.force('off');
    expect(await rt.caller.send('add', {})).toEqual(NONE);
    rt.internet.force('on'); await flush(); await rt.clock.advance(60_000);
    expect(sent).toHaveLength(0);
  });
  it('rule 6: an answer from before a user switch is dropped', async () => {
    const { rt, sent } = fake();
    rt.session.signInAs('anna');
    const a = rt.caller.send('list', {}); await flush();
    rt.session.signInAs('ben'); await sent[0]!.answer({ value: { of: 'anna' } });
    expect(await a).toEqual(NONE);
  });
  it('rule 7: signed_out ends the sign-in once for all waiting calls; no answer signs nobody out', async () => {
    const { rt, sent } = fake();
    rt.session.signInAs('anna');
    let ended = 0; rt.session.subscribe((how) => { if (how === 'ended') ended += 1; });
    const lost = rt.caller.send('add', {}); await flush(); await sent[0]!.lose(); await lost;
    expect(rt.session.user()).toBe('anna');
    const both = [rt.caller.send('list', {}), rt.caller.send('list', { a: 1 })]; await flush();
    await sent[1]!.answer({ code: 'signed_out' }); await sent[2]!.answer({ code: 'signed_out' }); await Promise.all(both);
    expect(ended).toBe(1); expect(rt.session.user()).toBeNull();
  });
  it('rule 8: a sign-in answer signs that demo user in, tokens are dropped, and the ID goes with every call', async () => {
    const { rt, sent } = fake();
    const a = rt.caller.send('enter', { code_typed: '1' }); await flush(); await sent[0]!.answer({ value: { user_id: 'anna', access_token: 'zzz' } });
    expect(await a).toEqual({ ok: true, value: { user_id: 'anna' } });
    void rt.caller.send('one', { task_id: 'a/b', day: '2027-01-01' }); await flush();
    expect(sent[1]!.url).toBe('/api/tasks/a%2Fb?day=2027-01-01');
    expect(sent[1]!.headers).toMatchObject({ 'x-mde-user': 'anna', 'x-mde-screen': 'SCR-006' });
    expect(sent[1]!.headers['x-mde-req']).toBeTruthy();
  });
  it('rule 9: the answer tells how wrong the phone clock is', async () => {
    const { rt, sent } = fake();
    void rt.caller.send('list', {}); await flush(); await sent[0]!.answer({ now: '2027-04-20T08:20:00Z' });
    expect(rt.clock.now()).toBe('2027-04-20T08:00:00Z'); expect(rt.clock.serverNow()).toBe('2027-04-20T08:20:00Z');
  });
});

describe('refresh and load again', () => {
  it('rule 1: the last good answer stays after a failure and across a restart, for each user', async () => {
    const one = fake(); one.rt.session.signInAs('anna');
    const r = one.rt.answers.read('list', {}); await flush(); await one.sent[0]!.answer({ value: { n: 1 } }); await r;
    const f = one.rt.answers.read('list', {}); await flush(); await one.sent[1]!.answer({ code: 'failed' }); await f;
    expect(one.rt.answers.view('list', {})).toMatchObject({ value: { n: 1 }, state: 'failed', loadedAt: '2027-04-20T08:00:00Z' });
    const two = fake({ phone: one.phone }); await two.rt.start();
    expect(two.rt.answers.view('list', {})).toMatchObject({ value: { n: 1 }, state: 'ready' });
    two.rt.session.signInAs('ben');
    expect(two.rt.answers.view('list', {}).value).toBeNull();
  });
  it('rules 3 and 4: a write reloads its calls, and a read sent before it never overwrites', async () => {
    const { rt, sent } = fake();
    let heard = 0; rt.answers.watch('list', {}, () => {}); rt.answers.whenLoadAgain('list', () => { heard += 1; });
    void rt.answers.read('list', {}); await flush();
    void rt.caller.send('add', {}); await flush(); await sent[1]!.answer({ value: { id: 'new' } });
    expect(heard).toBe(1); expect(sent).toHaveLength(3);
    await sent[2]!.answer({ value: { rows: 'new' } }); await sent[0]!.answer({ value: { rows: 'old' } });
    expect(rt.answers.view('list', {}).value).toEqual({ rows: 'new' });
  });
  it('rule 4: a read overtaken by a write with no reader waiting is asked again', async () => {
    const { rt, sent } = fake();
    const r = rt.answers.read('list', {}); await flush();
    void rt.caller.send('add', {}); await flush(); await sent[1]!.answer({ value: { id: 'new' } });
    await sent[0]!.answer({ value: { rows: 'old' } });
    expect(rt.answers.view('list', {}).value).toBeNull();
    await sent[2]!.answer({ value: { rows: 'new' } }); await r;
    expect(rt.answers.view('list', {}).value).toEqual({ rows: 'new' });
  });
});

describe('other data in an app where nobody signs in', () => {
  it('a screen that stays open is told to read again, though there is no user who changed', async () => {
    const { rt, sent } = fake();
    let life = -1; const reads: number[] = [];
    // what useCall does: its effect runs again when `life` is another number
    const look = () => { if (life !== rt.answers.life()) { life = rt.answers.life(); reads.push(life); void rt.answers.read('list', {}); } };
    const stop = rt.answers.watch('list', {}, look); look(); await flush();
    rt.wipe(); await flush(); // the tests and the demo panel load other data
    await sent[0]!.answer({ value: { rows: 'old' } });
    expect(rt.answers.view('list', {}).value).toBeNull();
    expect(reads.length).toBeGreaterThan(1);
    await sent.at(-1)!.answer({ value: { rows: 'new' } });
    expect(rt.answers.view('list', {})).toMatchObject({ value: { rows: 'new' }, state: 'ready' });
    stop();
    expect(rt.answers.shown('list')).toBe(false);
  });
});

describe('which call signs out', () => {
  it('rule 8: a yes to the sign-out call ends the sign-in; a no, or another write, does not', async () => {
    const which = { ...calls, signOut: call('signOut', { method: 'POST', writes: true, path: '/sign-out' }) };
    const { rt, sent } = fake({ calls: which });
    rt.session.signInAs('anna');
    const no = rt.caller.send('signOut', {}); await flush(); await sent[0]!.answer({ code: 'failed' });
    expect(await no).toMatchObject({ ok: false });
    const other = rt.caller.send('add', {}); await flush(); await sent[1]!.answer({ value: { id: 'x' } }); await other;
    expect(rt.session.user()).toBe('anna');
    const yes = rt.caller.send('signOut', {}); await flush(); await sent[2]!.answer({ value: {} });
    expect(await yes).toMatchObject({ ok: true });
    expect(rt.session.user()).toBeNull();
  });
});
