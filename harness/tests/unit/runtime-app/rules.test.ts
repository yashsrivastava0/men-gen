import { describe, expect, it } from 'vitest';
import { shouldAskAgain } from '../../../template/runtime/app/client/polling';
import { createIdle } from '../../../template/runtime/app/time/idle';
import { calls, fake, flush } from './fake';

const press = (f: ReturnType<typeof fake>, values = {}, about: string | null = 'a', onDone?: () => void) =>
  f.rt.action({ spec: calls.add!, id: 'SCR-006.add', about, values, changed: () => {}, ...(onDone ? { onDone } : {}) });

describe('sending once', () => {
  it('rule 1: two presses in one tick send once; another item is free', async () => {
    const f = fake();
    const first = press(f); const second = press(f); void press(f, {}, 'b'); await flush();
    expect(await second).toBeNull(); expect(f.sent).toHaveLength(2);
    await f.sent[0]!.answer({ value: { id: '1' } });
    expect(await first).toMatchObject({ ok: true, id: 'SCR-006.add.done' });
    void press(f); await flush(); expect(f.sent).toHaveLength(3);
  });
  it('rule 2: the mark stays after a lost answer, and is new after a clear answer or other values', async () => {
    const f = fake(); const key = (n: number) => (JSON.parse(f.sent[n]!.body!) as { save_key: string }).save_key;
    const a = press(f, { t: 1 }); await flush(); await f.sent[0]!.lose(); expect((await a)?.id).toBe('SCR-006.add.answer_lost');
    const b = press(f, { t: 1 }); await flush(); await f.sent[1]!.answer({ code: 'full' }); expect((await b)?.id).toBe('SCR-006.add.full');
    void press(f, { t: 1 }); await flush(); await f.sent[2]!.lose();
    void press(f, { t: 2 }); await flush();
    expect(key(1)).toBe(key(0)); expect(key(2)).not.toBe(key(1)); expect(key(3)).not.toBe(key(2));
  });
  it('rule 3: onDone runs though nobody listens any more; rule 4: offline names no_internet and sends nothing', async () => {
    const f = fake(); let done = 0;
    const a = press(f, {}, 'a', () => { done += 1; }); await flush(); await f.sent[0]!.answer({ value: { id: '1' } }); await a;
    expect(done).toBe(1);
    f.rt.internet.force('off');
    expect((await press(f))?.id).toBe('SCR-006.add.no_internet'); expect(f.sent).toHaveLength(1);
  });
  it('rule 5: atNextStart sends the stored job with its mark, keeps it without an answer, drops it at sign-out', async () => {
    const f = fake(); f.rt.session.signInAs('anna');
    f.rt.nextStart.add({ call: 'add', values: { t: 1 }, mark: 'mk1' });
    const g = fake({ phone: f.phone }); await g.rt.start(); await flush();
    expect(JSON.parse(g.sent[0]!.body!)).toEqual({ t: 1, save_key: 'mk1' });
    await g.sent[0]!.lose(); expect(g.rt.nextStart.jobs()).toHaveLength(1);
    const again = g.rt.nextStart.run(); await flush(); await g.sent[1]!.answer({ code: 'full' }); await again;
    expect(g.rt.nextStart.jobs()).toHaveLength(0);
    g.rt.nextStart.add({ call: 'add', values: {}, mark: 'mk2' }); g.rt.session.signOut(); g.rt.session.signInAs('anna');
    expect(g.rt.nextStart.jobs()).toHaveLength(0);
  });
});

describe('shared state', () => {
  it('changes only the named fields, null clears one, and it is there after a restart', async () => {
    const f = fake(); f.rt.session.signInAs('anna');
    f.rt.shared.set('draft', { title: 'van', count: 2 }); f.rt.shared.set('draft', { count: null });
    expect(f.rt.shared.get('draft')).toEqual({ title: 'van', count: null });
    const g = fake({ phone: f.phone }); await g.rt.start();
    expect(g.rt.shared.get('draft')?.title).toBe('van');
    g.rt.shared.set('draft', { title: null }); expect(g.rt.shared.get('draft')).toBeNull();
  });
  it('rule 2: a bad field is dropped alone, a broken text is dropped whole', async () => {
    const f = fake(); f.rt.session.signInAs('anna'); f.rt.shared.set('draft', { title: 'van', count: 2 }); f.rt.shared.set('mine', { title: 'x' });
    const key = (n: string) => [...f.phone.all.keys()].find((k) => k.endsWith(`shared.${n}`))!;
    f.phone.write(key('draft'), '{"title":"van","count":"two"}'); f.phone.write(key('mine'), '{oops');
    const g = fake({ phone: f.phone }); await g.rt.start();
    expect(g.rt.shared.get('draft')).toEqual({ title: 'van' }); expect(g.rt.shared.get('mine')).toBeNull();
  });
  it('rule 4 and owner: another user never sees the values, the phone keeps its own, sign_out empties for good', () => {
    const f = fake(); f.rt.session.signInAs('anna');
    for (const n of ['draft', 'mine', 'device']) f.rt.shared.set(n, { title: n });
    f.rt.session.signOut(); f.rt.session.signInAs('ben');
    expect(f.rt.shared.get('mine')).toBeNull(); expect(f.rt.shared.get('device')).toEqual({ title: 'device' });
    f.rt.session.signInAs('anna');
    expect(f.rt.shared.get('mine')).toEqual({ title: 'mine' }); expect(f.rt.shared.get('draft')).toBeNull();
  });
  it('rule 5: the second pretend phone has its own storage and phone ID', async () => {
    const f = fake(); f.rt.shared.set('device', { title: 'one' });
    const g = fake({ phone: f.phone, slot: '2' }); await g.rt.start();
    expect(g.rt.shared.get('device')).toBeNull(); expect(g.rt.phoneId).not.toBe(f.rt.phoneId);
  });
  it('the settings and the rules worker\'s function decide when a value is emptied', () => {
    const f = fake(); f.rt.shared.set('brief', { title: 'x' }); f.rt.shared.set('asked', { count: 3 });
    f.rt.shared.happened('screen_left', { names: ['brief'] }); expect(f.rt.shared.get('brief')).toBeNull(); expect(f.rt.shared.get('asked')).not.toBeNull();
    f.rt.shared.happened('call_ok', { call: 'add' }); expect(f.rt.shared.get('asked')).toBeNull();
  });
});

describe('the clock', () => {
  it('held: moves only when told; advance goes from timer to timer and settles between them', async () => {
    const { rt, moveReal } = fake(); const seen: string[] = [];
    rt.clock.every(5000, () => seen.push(rt.clock.now())); const stop = rt.clock.after(7000, () => seen.push('after')); rt.clock.after(8000, () => seen.push('no'))();
    moveReal(60_000); expect(rt.clock.now()).toBe('2027-04-20T08:00:00Z');
    let settled = 0; await rt.clock.advance(11_000, async () => { settled += 1; }); stop();
    expect(seen).toEqual(['2027-04-20T08:00:05Z', 'after', '2027-04-20T08:00:10Z']); expect(settled).toBe(3);
    rt.clock.release(); moveReal(1000); expect(rt.clock.now()).toBe('2027-04-20T08:00:12Z');
  });
  it('a day in a zone is the day there, and timers of a screen end with the screen', async () => {
    const { rt } = fake({ start: '2027-06-13T22:30:00Z' }); let n = 0;
    expect(rt.clock.today('Europe/Berlin')).toBe('2027-06-14'); expect(rt.clock.today('America/New_York')).toBe('2027-06-13');
    const leave = rt.scopes.enter(); rt.scopes.every(1000, () => { n += 1; }); await rt.clock.advance(2000); leave(); await rt.clock.advance(5000);
    expect(n).toBe(2);
  });
  it('a timer of a ready part lives on when the page in front ends: a list under it still lets a removed row go', async () => {
    const { rt } = fake({ start: '2027-06-13T08:00:00Z' }); const seen: string[] = [];
    const leave = rt.scopes.enter(); rt.scopes.after(1000, () => seen.push('page')); rt.scopes.lasting(1000, () => seen.push('part'));
    const off = rt.scopes.lasting(1000, () => seen.push('called off')); leave(); off();
    await rt.clock.advance(2000); expect(seen).toEqual(['part']);
  });
  it('awaySince: the longest span out of sight, endless when the app was closed', async () => {
    const { rt } = fake(); const from = rt.clock.now(); rt.hide(); await rt.clock.advance(90_000); rt.show();
    expect(rt.away.since(from)).toBe(90); expect(rt.away.since('2027-04-19T08:00:00Z')).toBe(Infinity);
  });
  it('a live call is asked again only in front, open and online', () => {
    const on = { live: true, refreshMs: 5000, focused: true, appOpen: true, online: true };
    expect(shouldAskAgain(on)).toBe(true);
    for (const off of [{ live: false }, { focused: false }, { appOpen: false }, { online: false }]) expect(shouldAskAgain({ ...on, ...off })).toBe(false);
  });
});

describe('app is idle', () => {
  it('waits for what is busy, not for endless motion, and names what never ended', async () => {
    const idle = createIdle(); idle.trackMotion('shimmer', { endless: true });
    const end = idle.trackMotion('sheet');
    expect(await idle.idle(20)).toEqual({ idle: false, waitingFor: ['motion sheet'] });
    const wait = idle.idle(1000); end(); end(); expect(await wait).toEqual({ idle: true, waitingFor: [] });
  });
  it('a call in flight is busy; a call parked by a test delay is not', async () => {
    const { rt, sent } = fake(); void rt.caller.send('list', {}); await flush(); expect(rt.idle.names()).toEqual(['call list']);
    await sent[0]!.answer({ value: 1 }); expect(rt.idle.names()).toEqual([]);
    // sent before the test parks it, as the first screen of an app without a sign-in does, and after
    void rt.caller.send('list', {}); expect(rt.idle.names()).toEqual(['call list']);
    rt.caller.delayed.add('list'); expect(rt.idle.names()).toEqual([]);
    void rt.caller.send('list', {}); await flush(); expect(rt.idle.names()).toEqual([]);
  });
});
