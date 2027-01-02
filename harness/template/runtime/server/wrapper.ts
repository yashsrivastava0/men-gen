/** One way for every call (design 3.5): the seven steps, in this order. */
import type { CallLogRow, CallSpec, Envelope } from '../contract';
import type { Clock } from './clock';
import { asFailure, CallFailure, crashCode, statusOf } from './errors';
import type { Faults } from './faults';
import { newId } from './ids';
import { blank, describeError, type Log, request, type RequestInfo } from './log';
import type { People } from './people';
import type { Services } from './services';
import type { Change, Read, Row, Store, Tx } from './store/contract';
import { StoreError } from './store/contract';
import { foldSame } from './store/checks';
import type { Generated, Handler, HandlerArgs, Me, Mode } from './types';

export interface CallRequest { spec: CallSpec; values: Record<string, unknown>; user: string; phone: string; by: CallLogRow['by']; info: Omit<RequestInfo, 'user' | 'call'>; files?: Row[]; fromText?: boolean }
export interface CallAnswer { status: number; envelope: Envelope; lost: boolean }
export interface CallContext {
  generated: Generated; store: Store; clock: Clock; log: Log; people: People; services: Services; faults: Faults; mode: Mode; version: string;
  calls: CallLogRow[]; ended: Set<string>; busy: { count: number };
}

export async function runCall(c: CallContext, r: CallRequest): Promise<CallAnswer> {
  const { spec } = r, started = performance.now(), at = c.clock.now();
  const forced = c.mode === 'production' ? null : c.faults.take(spec.name);
  c.busy.count++;
  return request.run({ ...r.info, user: r.user, call: spec.name }, async () => {
    let answer: { ok: true; value: unknown } | { ok: false; code: string; value: Record<string, unknown> | null };
    let error: unknown = null;
    try {
      if (forced && forced !== '!') throw new CallFailure(forced);
      answer = { ok: true, value: await steps(c, r, forced === '!') };
    } catch (e) {
      const failure = forced && e instanceof CallFailure && e.code === forced ? e : asFailure(spec, e);
      if (!failure) error = e;
      answer = { ok: false, code: failure?.code ?? crashCode(spec), value: failure?.value ?? null };
    }
    const lost = forced === '';
    const status = answer.ok ? 200 : statusOf(spec, answer.code);
    const outcome = lost ? 'no_answer' : answer.ok ? 'ok' : error ? 'crash' : answer.code;
    const ms = Math.round(performance.now() - started);
    c.log.line(error ? 'error' : 'info', { method: spec.method, path: spec.path, status, outcome, ms, ...(error ? { error: describeError(error) } : {}) });
    c.calls.push({ n: (c.calls.at(-1)?.n ?? 0) + 1, at, user: r.user, screen: r.info.screen, element: r.info.element, request: r.info.req, call: spec.name, values: blank(r.values), result: lost ? 'no_answer' : answer.ok ? 'ok' : answer.code, ms, by: r.by });
    if (c.calls.length > 5000) c.calls.shift();
    const wait = c.mode === 'production' ? 0 : c.faults.delayOf(spec.name);
    // Parked by a test: on a held clock only the test ends this, so waiting for it is no work. Counted, the test could
    // never be idle, and moving the clock asks for idle first.
    if (wait) { c.busy.count--; await c.clock.sleep(wait).finally(() => { c.busy.count++; }); }
    const data = await c.store.read((tx) => tx.get('_meta', 'meta'));
    const envelope: Envelope = { ok: answer.ok, code: answer.ok ? '' : answer.code, value: answer.value ?? null, requestId: r.info.req, now: c.clock.now(), data: String(data?.data ?? '') };
    return { status, envelope, lost };
  }).finally(() => { c.busy.count--; });
}

async function steps(c: CallContext, r: CallRequest, crash: boolean): Promise<unknown> {
  const { spec } = r, g = c.generated;
  // 1. the values, checked by the generated schema
  const input = checkInput(g, spec, r.values, r.fromText ?? false);
  // 2. who asks: only from the header, never from the body
  const known = c.mode === 'production' ? null : await c.store.read((tx) => c.people.find(tx, r.user));
  if (spec.signIn && (!known || known.away || c.ended.has(r.user))) throw new CallFailure('signed_out');
  if (spec.signIn && spec.roles.length && !spec.roles.some((x) => foldSame(x) === foldSame(known!.role))) throw new CallFailure('not_allowed');
  const me: Me = { userId: known?.row.id ?? '', role: known?.role ?? '', name: String(known?.row.name ?? ''), phone: r.phone };
  const load = g.handlers[spec.name];
  if (!load) throw new Error(`no handler for ${spec.name} in @generated/server/registry`);
  const module = await load(), handler: Handler = module.default;
  if (handler.isStub || module.isStub) throw new CallFailure('failed', { say: 'not built' });
  // 3. to 6. one transaction
  const out = spec.method === 'GET'
    ? await c.store.read((tx) => answerOf(c, spec, handler, { input, me, tx: readOnly(tx), crash }))
    : await inOneWrite(c, r, handler, input, me, crash);
  // 7. what goes out leaves after the commit
  if (spec.method !== 'GET') await c.services.deliver();
  if (!spec.signIn && out && typeof out === 'object') for (const v of Object.values(out)) if (typeof v === 'string') c.ended.delete(v);
  return out;
}

async function answerOf(c: CallContext, spec: CallSpec, handler: Handler, a: { input: Record<string, unknown>; me: Me; tx: Tx; crash: boolean }): Promise<unknown> {
  const now = c.clock.now();
  const fail: HandlerArgs['fail'] = (code, value = null, options = {}) => { throw new CallFailure(code, value, options.keep ?? false); };
  const result = await handler.run({ input: a.input, me: a.me, tx: a.tx, now, fail, send: c.services.sendFor(a.tx, now), later: c.services.laterFor(a.tx, spec.name, a.me.userId) });
  const checked = c.generated.outputs[spec.name]?.safeParse(result ?? {});
  if (checked && !checked.success) throw new Error(`the answer of ${spec.name} does not fit its schema: ${checked.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  if (a.crash) throw new Error('a crash the test asked for');
  return checked ? checked.data : result ?? {};
}

async function inOneWrite(c: CallContext, r: CallRequest, handler: Handler, input: Record<string, unknown>, me: Me, crash: boolean): Promise<unknown> {
  const { spec } = r;
  const key = spec.repeat === 'key' ? String(input[spec.keyField] ?? '') : '';
  const onceId = key ? JSON.stringify([spec.name, me.userId, key]) : '';
  const values = stable(input);
  const changes: Change[] = [];
  const once = async (): Promise<{ out: unknown; kept: CallFailure | null }> => c.store.write(async (tx) => {
    changes.length = 0; // the store may run this again
    // 4. sent before with this key: the first answer again
    const before = onceId ? await tx.get('_once', onceId) : null;
    if (before) {
      if (before.values !== values) throw new CallFailure('not_valid', { field: spec.keyField, fields: [spec.keyField], say: 'this key was already used with other values' });
      return { out: (before.answer as { value: unknown }).value, kept: null };
    }
    for (const file of r.files ?? []) await tx.add('_files', { ...file, user: me.userId, at: c.clock.now() });
    // 5. the handler, and its answer checked before anything is saved
    let out: unknown = null, kept: CallFailure | null = null;
    try { out = await answerOf(c, spec, handler, { input, me, tx, crash }); }
    catch (e) { if (e instanceof CallFailure && e.keep && asFailure(spec, e)) kept = e; else throw e; }
    // 6. the answer under its key, and who did what
    if (onceId && !kept) await tx.add('_once', { id: onceId, call: spec.name, user: me.userId, values, answer: { value: out }, at: c.clock.now() });
    await record(tx, changes, { actor: me.userId, role: me.role, call: spec.name, req: r.info.req, tap: r.info.tap, screen: r.info.screen, version: c.version, at: c.clock.now() });
    return { out, kept };
  }, { watch: (change) => { if (!change.thing.startsWith('_')) changes.push(change); } });
  let done: Awaited<ReturnType<typeof once>>;
  try { done = await once(); }
  catch (e) { // the same key at the same moment: the other one won, take its answer
    if (!(e instanceof StoreError && e.code === 'not_unique' && e.thing === '_once')) throw e;
    done = await once();
  }
  if (done.kept) throw done.kept;
  return done.out;
}

/** Activity rows, and which rows are the user's own now (design 3.7: a write by any call makes a row `user`). */
export async function record(tx: Tx, changes: Change[], who: Record<string, unknown>): Promise<void> {
  for (const { thing, id, before, after } of [...changes]) {
    await tx.add('_activity', { id: newId('act'), ...who, thing, thingId: id, before: blank(before), after: blank(after) });
    const markId = `${thing}/${id}`, mark = after ? 'user' : 'gone', old = await tx.get('_marks', markId);
    if (!old) await tx.add('_marks', { id: markId, thing, row: id, mark });
    else if (old.mark !== mark) await tx.change('_marks', markId, { mark });
  }
}

function readOnly(tx: Read): Tx {
  const no = async (): Promise<never> => { throw new StoreError('read_only', 'a GET call only reads. Make the call a POST, PUT, PATCH or DELETE to write'); };
  return { get: tx.get, find: tx.find, list: tx.list, count: tx.count, max: tx.max, lock: no, add: no, change: no, remove: no };
}

/** Values of an address are text. What the schema wants as a number, a yes or a list is turned into it, field by field. */
function checkInput(g: Generated, spec: CallSpec, given: Record<string, unknown>, fromText: boolean): Record<string, unknown> {
  const schema = g.inputs[spec.name];
  if (!schema) return given;
  let result = schema.safeParse(given);
  if (!result.success && fromText) {
    const values = { ...given };
    for (const name of new Set(result.error.issues.map((i) => String(i.path[0] ?? '')))) {
      const v = values[name];
      if (typeof v !== 'string') continue;
      let next: unknown = v;
      try { next = JSON.parse(v); } catch { /* plain text: it may be the only item of a list */ }
      values[name] = next;
      if (stillWrong(schema.safeParse(values), name)) values[name] = [v];
    }
    result = schema.safeParse(values);
  }
  if (result.success) return result.data as Record<string, unknown>;
  const fields = [...new Set(result.error.issues.map((i) => i.path.join('.')))];
  throw new CallFailure('not_valid', { field: fields[0] ?? '', fields, why: result.error.issues[0]?.message ?? '' });
}
const stillWrong = (r: ReturnType<Generated['inputs'][string]['safeParse']>, name: string): boolean => !r.success && r.error.issues.some((i) => String(i.path[0]) === name);
const stable = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
