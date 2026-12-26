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
import { createSession } from './state/session-core';
import { createShared, type KeepRules } from './state/shared-core';
import { createAway } from './time/away';
import { createClock, createScopes, type TimerPorts } from './time/clock-core';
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
  /** `shared.me` belongs to the runtime: filled from an answer's `me`, from a call named getMe, and from the sign-in. */
  const fillMe = (call: CallSpec, value: unknown) => {
    const spec = p.sharedSpecs.me;
    if (!spec || !session.user() || value === null || typeof value !== 'object') return;
    const v = value as Values;
    const from = (typeof v.me === 'object' && v.me !== null ? v.me : /^get_?me$/i.test(call.name) ? v : null) as Values | null;
    if (from) shared.set('me', Object.fromEntries(Object.entries(from).filter(([k]) => spec.fields[k])));
  };

  const caller = createCaller({
    calls, schemas: p.schemas, fetch: p.fetch, clock, idle, session, base, phoneId, version: p.version, screen: p.screen,
    reachable: internet.reachable, log: log.write,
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
    answered(call, result) {
      if (!result.ok) return;
      fillMe(call, result.value);
      if (!call.writes) return;
      answers.written(call.reloads);
      shared.happened('call_ok', { call: call.name });
      if (call.reloads.length > 0) void answers.loadAgain(...call.reloads);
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
  const refreshMe = async () => {
    const name = Object.keys(calls).find((n) => /^get_?me$/i.test(n));
    if (name && session.user() && p.sharedSpecs.me) await caller.send(name, {}, { by: 'runtime' });
  };

  session.subscribe((how) => {
    marks.empty();
    shared.userChanged();
    const id = session.user();
    if (id && p.sharedSpecs.me?.fields.id && shared.get('me')?.id !== id) shared.set('me', { id });
    answers.userChanged();
    log.info('session', { change: how });
    if (id) void refreshMe();
  });

  return {
    clock, scopes, idle, internet, away, log, session, shared, answers, nextStart, caller, locks, marks, refreshMe, place, phoneId,
    action: (o: Parameters<typeof runAction>[1]) => runAction({ locks, marks, online: internet.online, send: caller.send, log: log.write }, o),
    async start() {
      session.load();
      shared.load();
      shared.happened('app_closed');
      if (session.user() && internet.online()) { void refreshMe(); void nextStart.run(); }
    },
    hide() { away.hide(); shared.flush(); void log.flush(); },
    show() { away.show(); if (p.sharedSpecs.me?.reloadOn.includes('foreground')) void refreshMe(); },
    /** A test's full reset of the phone side. */
    wipe() {
      session.signOut();
      for (const name of shared.names()) shared.empty(name);
      p.secure.clear('mde.'); p.phone.clear('mde.'); p.phone.remove(DATA); // secure first: its list of names lies in the other store
      data = '';
      marks.empty(); shared.load(); answers.userChanged();
    },
  };
}
export type Runtime = ReturnType<typeof createRuntime>;
