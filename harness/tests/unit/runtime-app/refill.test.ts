/** Shared values a call fills, the sign-in flag, and what happens at the edges of the app's life. */
import { describe, expect, it } from 'vitest';
import { createLocks } from '../../../template/runtime/app/client/lock';
import { memoryKept } from '../../../template/runtime/app/state/kept';
import { clearOnFirstRun, LIST, withNames } from '../../../template/runtime/app/state/secure-names';
import type { SharedSpec } from '../../../template/runtime/contract';
import { call, calls, fake, flush, shared } from './fake';

const mine = (reloadOn: SharedSpec['reloadOn'], more: Partial<SharedSpec> = {}) => ({ box: shared('box', { filledBy: 'getBox', reloadOn, ...more }) });
const all = { ...calls, getBox: call('getBox', {}), rename: call('rename', { method: 'POST', writes: true }) };
const signedIn = (specs: Record<string, SharedSpec>) => { const f = fake({ calls: all, shared: specs }); f.rt.session.signInAs('anna'); return f; };
const asked = (f: ReturnType<typeof fake>, name = 'getBox') => f.sent.filter((s) => s.url === `/api/${name}`);

describe('reloadOn: a shared value is asked for again through the call that fills it', () => {
  it('app_open: at the start, and only its own fields are taken', async () => {
    const first = signedIn(mine(['app_open'])); const f = fake({ calls: all, shared: mine(['app_open']), phone: first.phone });
    await f.rt.start(); await flush(); await asked(f)[0]!.answer({ value: { title: 'van', other: 1 } });
    expect(f.rt.shared.get('box')).toEqual({ title: 'van' }); expect(asked(f)[0]!.headers['x-mde-by']).toBe('runtime');
  });
  it('online: when the internet comes back, not while it is away', async () => {
    const f = signedIn(mine(['online'])); f.rt.internet.force('off'); await flush(); expect(asked(f)).toHaveLength(0);
    f.rt.internet.force('on'); await flush(); expect(asked(f)).toHaveLength(1);
  });
  it('foreground: when the app comes back into sight', async () => {
    const f = signedIn(mine(['foreground'])); f.rt.hide(); await flush(); expect(asked(f)).toHaveLength(0);
    f.rt.show(); await flush(); expect(asked(f)).toHaveLength(1);
  });
  it('every: by the app clock, only while the app is open', async () => {
    const f = signedIn(mine(['every'], { everyMinutes: 2 })); await f.rt.start(); const before = asked(f).length;
    await f.rt.clock.advance(119_000, flush); expect(asked(f)).toHaveLength(before);
    await f.rt.clock.advance(1_000, flush); expect(asked(f)).toHaveLength(before + 1);
    await asked(f)[before]!.answer({ value: { title: 'x' } });
    f.rt.hide(); await f.rt.clock.advance(120_000, flush); expect(asked(f)).toHaveLength(before + 1);
  });
  it('call_ok: after the named call went well, not after another one, not after a failure', async () => {
    const f = signedIn(mine(['call_ok'], { reloadAfter: ['rename'] }));
    void f.rt.caller.send('enter', {}); await flush(); await f.sent.at(-1)!.answer({ value: {} }); expect(asked(f)).toHaveLength(0);
    void f.rt.caller.send('rename', {}); await flush(); await f.sent.at(-1)!.answer({ code: 'failed' }); expect(asked(f)).toHaveLength(0);
    void f.rt.caller.send('rename', {}); await flush(); await f.sent.at(-1)!.answer({ value: {} }); expect(asked(f)).toHaveLength(1);
  });
  it('an answer sent before the write never overwrites what the write brought', async () => {
    const f = signedIn(mine(['call_ok', 'foreground'], { reloadAfter: ['rename'] }));
    f.rt.show(); await flush(); void f.rt.caller.send('rename', {}); await flush(); await f.sent[1]!.answer({ value: {} });
    await f.sent[2]!.answer({ value: { title: 'new' } }); await f.sent[0]!.answer({ value: { title: 'old' } });
    expect(f.rt.shared.get('box')).toEqual({ title: 'new' });
  });
  it('nobody signed in: a call that needs a sign-in is not sent; without filledBy nothing happens', async () => {
    const f = fake({ calls: all, shared: mine(['foreground']) }); f.rt.show(); await flush(); expect(f.sent).toHaveLength(0);
    const g = signedIn({ box: shared('box', { reloadOn: ['foreground'] }) }); g.rt.show(); await flush(); expect(g.sent).toHaveLength(0);
  });
  it('loadAgain asks for the shared value too, once, also when a screen shows the same call', async () => {
    const f = signedIn(mine([])); void f.rt.loadAgain('getBox'); await flush(); expect(asked(f)).toHaveLength(1);
    await f.sent[0]!.answer({ value: { title: 'a' } });
    f.rt.answers.watch('getBox', {}, () => {}); void f.rt.loadAgain('getBox'); await flush(); expect(asked(f)).toHaveLength(2);
    await f.sent[1]!.answer({ value: { title: 'b' } }); expect(f.rt.shared.get('box')).toEqual({ title: 'b' });
  });
});

describe('which call signs in', () => {
  const join = (more: object) => ({ ...all, join: call('join', { method: 'POST', writes: true, signIn: false, ...more }) });
  const user = async (which: ReturnType<typeof join>, value: unknown) => {
    const f = fake({ calls: which }); void f.rt.caller.send('join', {}); await flush(); await f.sent[0]!.answer({ value }); return f.rt.session.user();
  };
  it('the flag decides, whatever the person is called in the answer', async () => {
    expect(await user(join({ signsIn: true }), { parent: { id: 'anna' }, new: true })).toBe('anna');
    expect(await user(join({ signsIn: true }), { parent_id: 'ben' })).toBe('ben');
    expect(await user(join({ signsIn: true }), { parent: { id: 'a' }, box: { id: 'b' } })).toBeNull(); // two candidates: never a guess
  });
  it('the name the book gives it under wins, also among other IDs: a phone that signs in to a flat', async () => {
    const answer = { phone_id: 'phone-1', flat_id: 'flat-1', who: { id: 'x' } };
    expect(await user(join({ signsIn: true, personIn: 'phone_id' }), answer)).toBe('phone-1');
    expect(await user(join({ signsIn: true, personIn: 'who.id' }), answer)).toBe('x');
    expect(await user(join({ signsIn: true, personIn: 'phone_id' }), { phone_id: null, flat_id: null })).toBeNull();
  });
  it('once any call has the flag, a call without it signs nobody in; with no flag at all the shape decides', async () => {
    const flagged = { ...join({}), enter: { ...calls.enter!, signsIn: true } };
    expect(await user(flagged, { user_id: 'anna' })).toBeNull();
    expect(await user(join({}), { user_id: 'anna' })).toBe('anna');
  });
});

describe('the edges of the app\'s life', () => {
  it('first run: secure values left over from a removed app go, also those of a user; the second run keeps them', () => {
    const chip = memoryKept(); const before = withNames(chip);
    before.write('mde.box.d1.1.uanna.shared.key', 'secret'); before.write('mde.box.d1.1.-.shared.pin', '1');
    const secure = withNames(chip); const ordinary = memoryKept(); // installed again: the ordinary store is new
    expect(clearOnFirstRun(ordinary, secure)).toBe(true); expect([...chip.all.keys()]).toEqual([]);
    secure.write('mde.a', 'x'); expect(clearOnFirstRun(ordinary, secure)).toBe(false); expect(secure.read('mde.a')).toBe('x');
    secure.remove('mde.a'); expect(chip.read(LIST)).toBeNull();
  });
  it('going to the background writes values again whose first save failed', () => {
    const phone = memoryKept(); const write = phone.write; const f = fake({ phone }); f.rt.session.signInAs('anna');
    phone.write = () => { throw new Error('full'); }; f.rt.shared.set('draft', { title: 'van' }); phone.write = write;
    const kept = () => [...phone.all.entries()].find(([k]) => k.endsWith('shared.draft'))?.[1];
    expect(f.rt.shared.get('draft')).toEqual({ title: 'van' }); expect(kept()).toBeUndefined();
    f.rt.hide(); expect(kept()).toBe('{"title":"van"}');
  });
  it('the day is told at midnight, when the clock is set, and on coming back; not in between', async () => {
    const start = new Date(2027, 5, 13, 23, 59, 50).toISOString(); const f = fake({ start }); const seen: string[] = [];
    const stop = f.rt.day.subscribe(() => seen.push(f.rt.day.today()));
    await f.rt.clock.advance(9_000); expect(seen).toEqual([]);
    await f.rt.clock.advance(1_000); expect(seen).toEqual(['2027-06-14']);
    await f.rt.clock.advance(24 * 3_600_000); expect(seen).toEqual(['2027-06-14', '2027-06-15']);
    f.rt.clock.set(new Date(2027, 5, 20, 12).toISOString()); expect(seen.at(-1)).toBe('2027-06-20');
    stop(); const waiting = f.rt.clock.waiting(); await f.rt.clock.advance(48 * 3_600_000); expect(seen).toHaveLength(3); expect(waiting).toBe(0);
  });
  it('busy is told to everyone who shows the button, so a compiled screen never keeps an old answer', () => {
    const locks = createLocks(); let told = 0; const stop = locks.subscribe(() => { told += 1; });
    locks.take('a'); locks.take('a'); expect(told).toBe(1); locks.free('a'); locks.free('a'); expect(told).toBe(2); stop(); locks.take('b'); expect(told).toBe(2);
  });
});
