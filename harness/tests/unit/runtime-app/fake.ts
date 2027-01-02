/** A hand-written fake of the generated modules, a tiny fetch in memory and timers moved by hand. */
import { createRuntime } from '../../../template/runtime/app/runtime-core';
import { memoryKept } from '../../../template/runtime/app/state/kept';
import type { CallSpec, SharedSpec } from '../../../template/runtime/contract';

export const call = (name: string, more: Partial<CallSpec>): CallSpec => ({
  name, id: 'OP-1', method: 'GET', path: `/${name}`, pathFields: [], area: 'a', signIn: true, roles: [], writes: false, repeat: 'none',
  keyField: '', timeLimitMs: 10_000, live: false, refreshMs: 0, reloads: [], errors: {}, ...more,
});
export const calls: Record<string, CallSpec> = {
  list: call('list', { live: true, refreshMs: 5000 }),
  add: call('add', { method: 'POST', writes: true, repeat: 'key', keyField: 'save_key', reloads: ['list'], errors: { full: 409 } }),
  enter: call('enter', { method: 'POST', writes: true, signIn: false }),
  one: call('one', { path: '/tasks/{task_id}' }),
};
export const shared = (name: string, more: Partial<SharedSpec>): SharedSpec => ({ name, fields: { title: { type: 'text', many: false }, count: { type: 'whole_number', many: false } }, keptIn: 'phone', owner: 'user', emptyOn: [], reloadOn: [], ...more });
export const sharedSpecs: Record<string, SharedSpec> = {
  draft: shared('draft', { emptyOn: ['sign_out'] }),
  mine: shared('mine', {}),
  device: shared('device', { owner: 'phone' }),
  brief: shared('brief', { keptIn: 'memory', emptyOn: ['screen_left'] }),
  asked: shared('asked', {}),
};
export const flush = async () => { for (let i = 0; i < 30; i += 1) await Promise.resolve(); };
export type Answer = { ok?: boolean; code?: string; value?: unknown; raw?: string; now?: string; data?: string };
export interface Sent { url: string; method: string; headers: Record<string, string>; body: string | undefined; answer(a: Answer): Promise<void>; lose(): Promise<void> }

interface Options { phone?: ReturnType<typeof memoryKept>; slot?: string; start?: string; calls?: Record<string, CallSpec>; shared?: Record<string, SharedSpec> }
export function fake(o: Options = {}) {
  const sent: Sent[] = [];
  const logged: string[] = []; // what the log sent home
  let real = Date.parse(o.start ?? '2027-04-20T08:00:00Z');
  const phone = o.phone ?? memoryKept();
  const rt = createRuntime({
    app: 'box', version: '1', calls: o.calls ?? calls, sharedSpecs: o.shared ?? sharedSpecs, slot: o.slot ?? '1', phone, secure: memoryKept(), base: () => '', screen: () => 'SCR-006',
    schemas: { outputs: { add: { safeParse: (v) => ({ success: typeof v === 'object' && v !== null && 'id' in v, data: v, error: 'no id' }) } } },
    keep: { asked: (value: { count?: number }) => ((value.count ?? 0) > 2 ? 'empty' : 'keep') } as never,
    timers: { realNow: () => real, setTimer: () => 0, clearTimer: () => {} },
    fetch: (url, init) => new Promise((resolve, reject) => {
      if (url.endsWith('/_log')) return logged.push(init.body ?? ''), resolve({ ok: true, status: 200, text: async () => '' });
      sent.push({
        url, method: init.method, headers: init.headers, body: init.body,
        answer: async (a) => {
          const text = a.raw ?? JSON.stringify({ ok: a.ok ?? !a.code, code: a.code ?? '', value: a.value ?? null, requestId: 'r', now: a.now ?? '', data: a.data ?? '' });
          resolve({ ok: true, status: 200, text: async () => text });
          await flush();
        },
        lose: async () => { reject(new Error('gone')); await flush(); },
      });
    }),
  });
  rt.clock.hold();
  return { rt, sent, logged, phone, moveReal: (ms: number) => { real += ms; } };
}
