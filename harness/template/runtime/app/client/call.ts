/** The calls that never throw (design 3.2). Every rule number below is a rule of that section. */
import { type CallSpec, type Envelope, HEADERS, type Result } from '../../contract';
import type { Clock } from '../time/clock-core';
import type { Idle } from '../time/idle';

export type Values = Record<string, unknown>;
type Schema = { safeParse(v: unknown): { success: boolean; data?: unknown; error?: unknown } };
export type AnyResult = Result<unknown, string>;
export interface Answered { ok: boolean; status: number; headers?: { get(name: string): string | null }; text(): Promise<string> }
export type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<Answered>;
export interface Meta { by?: 'press' | 'refresh' | 'runtime'; element?: string; tap?: string }
export interface ClientPorts {
  calls: Record<string, CallSpec>;
  schemas: { outputs: Record<string, Schema | undefined> };
  fetch: Fetch;
  clock: Pick<Clock, 'after' | 'ms' | 'learnServerTime'>;
  idle: Pick<Idle, 'begin'>;
  session: { user(): string | null; count(): number; signInAs(id: string): void; signOut(): void; end(): void };
  base(): string; // '' on the web: the same origin
  phoneId: string;
  version: string;
  world?(): string | null;
  screen(): string;
  reachable(): boolean;
  log(line: Values): void;
  /** the bytes of a picked file as a `data:` address */
  readLocal?(uri: string): Promise<string>;
  /** Before the answer is handed on: the data set it came from, and what a good write brings with it. */
  dataSet?(id: string): void;
  answered?(call: CallSpec, result: AnyResult, sentAt: number): void;
  sending?(call: CallSpec): number;
}

/** What a picker hands out: an address only this phone or page can read, so the bytes themselves have to travel. */
const LOCAL = /^(?:blob:|file:\/\/|content:\/\/)\S+$/;
const isLocal = (v: unknown): v is string => typeof v === 'string' && LOCAL.test(v);
const holdsLocal = (values: Values): boolean => Object.values(values).some((v) => isLocal(v) || (Array.isArray(v) && v.some(isLocal)));
async function carried(values: Values, read: (uri: string) => Promise<string>): Promise<Values> {
  const one = async (v: unknown) => (isLocal(v) ? read(v) : v);
  const out: Values = {};
  for (const [name, v] of Object.entries(values)) out[name] = Array.isArray(v) ? await Promise.all(v.map(one)) : await one(v);
  return out;
}

const NO_ANSWER = { ok: false, code: '', value: null } as const;
const failed = (value: Values | null = null) => ({ ok: false, code: 'failed', value }) as const;
const TOKEN = /(^|_)(token|jwt|bearer)$/i;
let made = 0;
export const newId = (kind: string): string => `${kind}_${Date.now().toString(36)}${(made += 1).toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;

/** Fields named like tokens are never handed on (PLAN gap 7). */
export function withoutTokens(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(withoutTokens);
  if (v === null || typeof v !== 'object') return v;
  return Object.fromEntries(Object.entries(v).filter(([k]) => !TOKEN.test(k)).map(([k, x]) => [k, withoutTokens(x)]));
}
/**
 * The demo user a sign-in call answers with, if it does. `flagged`: the generated calls say themselves which ones sign in
 * (`signsIn`); without that we guess by the shape: a write that needs no sign-in and answers with a user.
 */
export function signedInUser(spec: CallSpec, value: unknown, flagged = false): string | null {
  if (value === null || typeof value !== 'object') return null;
  if (flagged ? !spec.signsIn : spec.signIn || !spec.writes) return null;
  const v = value as Values;
  const said = spec.personIn?.split('.').reduce<unknown>((at, name) => (at as Values | null | undefined)?.[name], v);
  if (typeof said === 'string' && said) return said;
  if (typeof v.user_id === 'string' && v.user_id) return v.user_id;
  for (const name of ['me', 'user']) {
    const id = (v[name] as Values | null | undefined)?.id;
    if (typeof id === 'string' && id) return id;
  }
  if (!flagged) return null;
  // The flag is sure that a person signs in, so other names of that person count too, but only when there is one candidate.
  const ids = [v.id, ...Object.values(v).map((x) => (x !== null && typeof x === 'object' ? (x as Values).id : undefined))].filter((x) => typeof x === 'string' && x !== '');
  const named = Object.entries(v).filter(([k, x]) => k.endsWith('_id') && typeof x === 'string' && x !== '').map(([, x]) => x);
  const only = new Set(ids.length > 0 ? ids : named);
  return only.size === 1 ? ([...only][0] as string) : null;
}
/**
 * The call that ends the sign-in on this phone. No screen handles a sign-in (design 3.2, rule 8), so the runtime drops the ID itself.
 * The generated calls carry no flag for it: a write of a signed-in person that is named, or addressed, as signing out.
 */
export function signsOut(spec: CallSpec): boolean {
  return spec.writes && spec.signIn && [spec.name, spec.path.split('/').pop() ?? ''].some((text) => /^(sign|log)[_-]?out$/i.test(text));
}
export function envelopeOf(text: string): Envelope | null {
  try {
    const e = JSON.parse(text) as Partial<Envelope> | null;
    if (!e || typeof e !== 'object' || typeof e.ok !== 'boolean' || typeof e.code !== 'string' || typeof e.requestId !== 'string') return null;
    return e as Envelope;
  } catch { return null; }
}
/** Path fields go into the path; the rest is the question (GET, DELETE) or the JSON body. Text as it is, everything else as JSON. */
export function addressOf(spec: CallSpec, values: Values): { path: string; body?: string } {
  const rest: Values = { ...values };
  const path = spec.path.replace(/\{(\w+)\}/g, (_all, name: string) => {
    const v = rest[name];
    if (v === undefined || v === null || v === '') throw new Error(`the call ${spec.name} needs a value for ${name}`);
    delete rest[name];
    return encodeURIComponent(String(v));
  });
  if (spec.method !== 'GET' && spec.method !== 'DELETE') return { path, body: JSON.stringify(rest) };
  const ask = Object.entries(rest).filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(typeof v === 'string' ? v : JSON.stringify(v))}`).join('&');
  return { path: ask ? `${path}?${ask}` : path };
}

export function createCaller(ports: ClientPorts) {
  const flagged = Object.values(ports.calls).some((c) => c.signsIn !== undefined);
  // Calls a test parks on the held clock do not count as busy. The first screen may have sent one before the test said so.
  const parked = new Set<string>();
  const counted = new Set<{ name: string; end: () => void }>();
  const delayed = {
    add(name: string): void { parked.add(name); for (const one of counted) if (one.name === name) one.end(); },
    clear: (): void => parked.clear(),
  };

  const once = (spec: CallSpec, values: Values, meta: Meta, request: string): Promise<{ result: AnyResult; late: boolean }> => {
    const { path, body } = addressOf(spec, values);
    const user = ports.session.user();
    const world = ports.world?.() ?? null;
    const headers: Record<string, string> = {
      accept: 'application/json', [HEADERS.request]: request, [HEADERS.phone]: ports.phoneId, [HEADERS.version]: ports.version,
      [HEADERS.by]: meta.by ?? 'press', [HEADERS.screen]: ports.screen(), [HEADERS.tap]: meta.tap ?? request,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(user ? { [HEADERS.user]: user } : {}), ...(meta.element ? { [HEADERS.element]: meta.element } : {}), ...(world ? { [HEADERS.world]: world } : {}),
    };
    return new Promise((resolve) => {
      const stopper = new AbortController();
      let over = false;
      // Rule 3: once we gave up, a later answer finds `over` and is ignored.
      const finish = (result: AnyResult, late = false) => { if (over) return; over = true; stop(); resolve({ result, late }); };
      const stop = ports.clock.after(spec.timeLimitMs, () => { finish(NO_ANSWER, true); stopper.abort(); }); // rule 2
      Promise.resolve()
        .then(() => ports.fetch(`${ports.base()}/api${path}`, { method: spec.method, headers, signal: stopper.signal, ...(body === undefined ? {} : { body }) }))
        .then(async (answer) => {
          const envelope = envelopeOf(await answer.text());
          if (!envelope) return finish(NO_ANSWER); // rule 2: a tunnel's page, a 502, a Wi-Fi login page
          if (over) return;
          if (envelope.now) ports.clock.learnServerTime(envelope.now); // rule 9
          if (envelope.data) ports.dataSet?.(envelope.data);
          finish(read(spec, envelope, meta));
        })
        .catch(() => finish(NO_ANSWER));
    });
  };

  const read = (spec: CallSpec, e: Envelope, meta: Meta): AnyResult => {
    if (e.ok) {
      const schema = ports.schemas.outputs[spec.name];
      const fits = schema ? schema.safeParse(e.value) : { success: true, data: e.value };
      if (fits.success) return { ok: true, value: withoutTokens(fits.data) };
      ports.log({ level: 'error', kind: 'call', call: spec.name, request: e.requestId, text: 'the answer does not fit its schema', error: String(fits.error).slice(0, 800) });
      return failed(); // rule 1
    }
    const value = e.value !== null && typeof e.value === 'object' ? (withoutTokens(e.value) as Values) : null;
    if (e.code === 'signed_out' || e.code === 'failed' || e.code in spec.errors || e.code === 'not_valid') return { ok: false, code: e.code, value };
    // the runtime asks for `me` by itself, also for a person whose role may not ask that (the staff of a shop): no fault of a screen
    const ownGuess = e.code === 'not_allowed' && meta.by === 'runtime';
    ports.log(ownGuess ? { level: 'info', kind: 'call', call: spec.name, request: e.requestId, text: 'this person may not ask this call' }
      : { level: 'error', kind: 'call', call: spec.name, request: e.requestId, text: `the call answered with the unknown code "${e.code}"` });
    return failed(value); // rule 1
  };

  const send = async (name: string, values: Values = {}, meta: Meta = {}): Promise<AnyResult> => {
    const spec = ports.calls[name];
    const began = ports.clock.ms();
    const request = newId('req');
    const busy = { name, end: parked.has(name) ? () => {} : ports.idle.begin(`call ${name}`) };
    counted.add(busy);
    try {
      if (!spec) throw new Error(`there is no call "${name}"`);
      const count = ports.session.count();
      const sentAt = ports.sending?.(spec) ?? 0;
      let result: AnyResult = NO_ANSWER;
      // a read sends no file; a file is read before the time limit starts
      const given = ports.readLocal && spec.method !== 'GET' && spec.method !== 'DELETE' && holdsLocal(values) ? await carried(values, ports.readLocal) : values;
      if (ports.reachable() && ports.session.count() === count) {
        const first = await once(spec, given, meta, request);
        result = first.result;
        // Rule 4: a write is never sent again by itself; a read once more, but not after its time was up.
        if (!spec.writes && !result.ok && result.code === '' && !first.late && ports.session.count() === count && ports.reachable()) {
          result = (await once(spec, given, meta, request)).result;
        }
      }
      if (ports.session.count() !== count) { // rule 6: an answer from before a sign-out or a user switch
        ports.log({ level: 'info', kind: 'call', call: name, request, text: 'answer dropped: another sign-in' });
        return NO_ANSWER;
      }
      const user = result.ok ? signedInUser(spec, result.value, flagged) : null;
      if (result.ok && spec.signsIn && !user) ports.log({ level: 'error', kind: 'call', call: name, request, text: 'the sign-in answered without saying who signed in' });
      if (user) ports.session.signInAs(user); // rule 8
      if (result.ok && signsOut(spec)) ports.session.signOut(); // rule 8
      if (!result.ok && result.code === 'signed_out') ports.session.end(); // rule 7: the counter moves on, so it happens once
      ports.answered?.(spec, result, sentAt);
      if (result.ok || result.code !== '') return result;
      ports.log({ level: 'info', kind: 'call', call: name, request, result: 'no_answer', ms: ports.clock.ms() - began, by: meta.by ?? 'press' });
      return result;
    } catch (e) { // rule 1: a bug in here is a "failed", never a throw
      ports.log({ level: 'error', kind: 'call', call: name, request, text: 'the call broke inside the app', error: e instanceof Error ? e.message : String(e) });
      return failed();
    } finally {
      busy.end();
      counted.delete(busy);
    }
  };
  return { send, delayed };
}
export type Caller = ReturnType<typeof createCaller>;
