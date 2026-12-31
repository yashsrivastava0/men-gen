/** Puts the plain parts together. Everything that differs between a phone, a browser and a unit test comes in as an argument. */
import type { CallSpec, SharedSpec } from '../contract';
import { runAction } from './client/action';
import { createAnswers } from './client/answers';
import { type ClientPorts, createCaller, type Fetch, newId, type Values } from './client/call';
import { createLocks } from './client/lock';
import { createMarks } from './client/marks';
import { createLog } from './log/log-core';
import type { Kept, Place } from './state/kept';
import { createNextStart } from './state/next-start';
import { createRefill } from './state/refill';
import { createSession } from './state/session-core';
import { createShared, type KeepRules } from './state/shared-core';
import { createAway } from './time/away';
import { createClock, createScopes, type TimerPorts } from './time/clock-core';
import { createDay } from './time/day';
import { createIdle } from './time/idle';
import { createInternet } from './time/internet-core';

export interface RuntimePorts {
  app: string;
  version: string;
  calls: Record<string, CallSpec>;
  schemas: ClientPorts['schemas'];
  sharedSpecs: Record<string, SharedSpec>;
  keep?: KeepRules;
  fetch: Fetch;
  phone: Kept;
  secure: Kept;
  slot: string;
  base(): string;
  screen(): string;
  timers: TimerPorts;
  readLocal?: ClientPorts['readLocal'];
}

export function createRuntime(p: RuntimePorts) {
  const { calls } = p;
  const DATA = `mde-data.${p.app}.${p.slot}`;
  const PHONE = `mde-phone.${p.app}.${p.slot}`;
  let data = p.phone.read(DATA) ?? '';
  let phoneId = p.phone.read(PHONE);
  if (!phoneId) { phoneId = newId('phone'); p.phone.write(PHONE, phoneId); }
  const place = (): Place => ({ app: p.app, data, phone: p.slot });

  const clock = createClock(p.timers);
  const scopes = createScopes(clock);
  const idle = createIdle((fn, ms) => p.timers.setTimer(fn, ms));
  const internet = createInternet();
  const away = createAway(clock.ms);
  const base = p.base;
  const log = createLog({
    now: clock.now,
    later: (fn) => { p.timers.setTimer(fn, 500); }, // real time: a held clock must not stop the log
    send: async (lines) => (internet.reachable()
      ? (await p.fetch(`${base()}/_log`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines }) })).ok : false),
  });
  const marks = createMarks();
  const session = createSession({
    phone: p.phone, place,
    leaving: (how) => { shared.happened(how === 'other_user' ? 'other_user' : 'sign_out'); if (how !== 'other_user') nextStart.drop(session.user()); },
  });
  const shared = createShared({
    specs: p.sharedSpecs, phone: p.phone, secure: p.secure, place, user: session.user, now: clock.now,
    ...(p.keep ? { keep: p.keep } : {}), log: (line) => log.write({ level: 'error', ...line }),
  });
  const caller = createCaller({
    calls, schemas: p.schemas, fetch: p.fetch, clock, idle, session, base, phoneId, version: p.version, screen: p.screen,
    reachable: internet.reachable, log: log.write,
    ...(p.readLocal ? { readLocal: p.readLocal } : {}),
    dataSet(id) {
      if (id === data) return;
      const first = data === '';
      const user = session.user();
      const before = Object.fromEntries(shared.names().map((n) => [n, shared.get(n)]));
      data = id;
      p.phone.write(DATA, id);
      if (!first) { session.load(); shared.load(); answers.userChanged(); return; } // other data: that data's own values
      if (user) p.phone.write(session.key(), user);
      for (const [n, v] of Object.entries(before)) if (v) shared.seed(n, v);
    },
    sending: () => refill.sending(),
    answered(call, result, sentAt) {
      if (!result.ok) return;
      refill.take(call, result.value, sentAt);
      if (!call.writes) return;
      answers.written(call.reloads);
      shared.happened('call_ok', { call: call.name });
      if (call.reloads.length > 0) void answers.loadAgain(...call.reloads);
      void refill.written(call);
    },
  });
  const answers = createAnswers({ calls, phone: p.phone, place, user: session.user, online: internet.online, now: clock.now, send: caller.send });
  const nextStart = createNextStart({
    phone: p.phone, place, user: session.user,
    send: async (job) => {
      const key = calls[job.call]?.keyField;
      const r = await caller.send(job.call, key ? { ...job.values, [key]: job.values[key] ?? job.mark } : job.values, { by: 'runtime' });
      return { ok: r.ok, code: r.ok ? '' : r.code };
    },
  });
  const locks = createLocks();
  let open = true; // the app is in sight
  const refill = createRefill({
    specs: p.sharedSpecs, calls, clock, user: session.user, online: internet.online, open: () => open, shown: answers.shown,
    set: shared.set, send: (call) => caller.send(call, {}, { by: 'runtime' }), log: log.write,
  });
  internet.subscribe(() => { if (internet.online()) void refill.happened('online'); });
  const day = createDay(clock);

  session.subscribe((how) => {
    marks.empty();
    shared.userChanged();
    const id = session.user();
    if (id && p.sharedSpecs.me?.fields.id && shared.get('me')?.id !== id) shared.set('me', { id });
    answers.userChanged();
    log.info('session', { change: how });
    if (id) void refill.signedIn();
  });

  return {
    clock, scopes, idle, internet, away, log, session, shared, answers, refill, day, nextStart, caller, locks, marks, place, phoneId,
    /** Everything that shows these calls loads again: screens, and the shared values they fill. */
    loadAgain: async (...names: string[]) => { await Promise.all([answers.loadAgain(...names), refill.calls(names)]); },
    action: (o: Parameters<typeof runAction>[1]) => runAction({ locks, marks, online: internet.online, send: caller.send, log: log.write }, o),
    async start() {
      session.load();
      shared.load();
      shared.happened('app_closed');
      refill.start();
      void refill.happened('app_open');
      if (session.user() && internet.online()) void nextStart.run();
    },
    hide() { open = false; away.hide(); shared.flush(); void log.flush(); },
    show() { open = true; away.show(); day.check(); void refill.happened('foreground'); },
    /** A test's full reset of the phone side. */
    wipe() {
      session.signOut();
      for (const name of shared.names()) shared.empty(name);
      p.secure.clear('mde.'); p.phone.clear('mde.'); p.phone.remove(DATA);
      data = '';
      marks.empty(); shared.load(); answers.userChanged();
    },
  };
}
export type Runtime = ReturnType<typeof createRuntime>;
