/** /__test and /__demo: starting states, clock, failures, the other person, saved data, the demo panel. Never in production. */
import type { Context } from 'hono';
import type { DemoSetName, StartingState } from '../../contract';
import type { Server } from '../app';
import { mergeDemo } from '../demo-merge';
import { newId } from '../ids';
import { runCall } from '../wrapper';
import { onlyLocal } from './local';

const SETS = ['typical', 'full', 'broken', 'empty'];
const bad = (c: Context, why: unknown) => c.json({ ok: false, code: 'bad_request', say: why instanceof Error ? why.message : String(why) }, 422);
async function body<T>(c: Context): Promise<T> { return (await c.req.json().catch(() => ({}))) as T; }

export function testRoutes(s: Server): void {
  s.hono.use('/__test/*', onlyLocal);
  /** `Thing/id` of every row the starting state had: what came since is what the test has made */
  let before = new Set<string>();
  s.hono.post('/__test/load', async (c) => {
    const state = await body<StartingState>(c);
    if (!SETS.includes(state.base)) return bad(c, `base is one of ${SETS.join(', ')}`);
    try {
      const data = await s.load(state);
      if (state.user && !(await s.store.read((tx) => s.people.find(tx, state.user!)))) return bad(c, `the user ${state.user} is not in the data`);
      before = new Set((await s.store.read((tx) => tx.list('_marks'))).rows.map((m) => m.id));
      return c.json({ ok: true, data, now: s.clock.now() });
    } catch (error) { return bad(c, error); }
  });
  s.hono.post('/__test/clock', async (c) => {
    const o = await body<{ set?: string; advance?: number; hold?: boolean; release?: boolean }>(c);
    if (o.set !== undefined && Number.isNaN(Date.parse(o.set))) return bad(c, 'set takes a moment like 2027-01-05T18:40:00Z');
    try {
      if (o.hold) s.clock.hold();
      if (o.set) { s.clock.set(o.set); await s.jobs.tick(); }
      if (o.advance) await s.jobs.advance(o.advance);
      if (o.release) s.clock.release();
      await s.store.write((tx) => tx.change('_meta', 'meta', { clock_offset_ms: Math.round(s.clock.offset()) }));
    } catch (error) { return bad(c, error); }
    return c.json({ now: s.clock.now() });
  });
  s.hono.post('/__test/fail', async (c) => {
    const o = await body<{ call: string; code: string; times?: number }>(c);
    if (!s.generated.calls[o.call] && !/^send\./.test(o.call ?? '')) return bad(c, `there is no call "${o.call}"`);
    s.faults.set(o.call, o.code ?? '', o.times);
    return c.json({ ok: true });
  });
  s.hono.post('/__test/delay', async (c) => { const o = await body<{ call: string; ms: number }>(c); if (!s.generated.calls[o.call]) return bad(c, `there is no call "${o.call}"`); s.faults.delay(o.call, Number(o.ms)); return c.json({ ok: true }); });
  s.hono.post('/__test/as', async (c) => {
    const o = await body<{ user: string; call: string; values?: Record<string, unknown> }>(c), spec = s.generated.calls[o.call];
    if (!spec) return bad(c, `there is no call "${o.call}"`);
    const r = await runCall(s, { spec, values: o.values ?? {}, user: o.user ?? '', phone: `phone-${o.user}`, by: 'press', info: { req: newId('req'), tap: '', screen: '', element: '' } });
    return c.json(r.lost ? { ...r.envelope, ok: false, code: '', value: null } : r.envelope);
  });
  s.hono.post('/__test/session', async (c) => { const o = await body<{ user: string; ended: boolean }>(c); if (o.ended) s.ended.add(o.user); else s.ended.delete(o.user); return c.json({ ok: true }); });
  s.hono.get('/__test/data', async (c) => {
    const thing = c.req.query('thing') ?? '', id = c.req.query('id');
    try {
      return c.json(await s.store.read<unknown>(async (tx) => {
        if (id) return tx.get(thing, id);
        const { rows } = await tx.list(thing);
        return c.req.query('added') ? rows.filter((r) => !before.has(`${thing}/${r.id}`)) : rows;
      }));
    } catch (error) { return bad(c, error); }
  });
  s.hono.get('/__test/calls', (c) => c.json(s.calls.filter((r) => (!c.req.query('call') || r.call === c.req.query('call')) && (!c.req.query('user') || r.user === c.req.query('user')))));
  s.hono.get('/__test/messages', async (c) => c.json(await messages(s, c.req.query('user'))));
  s.hono.get('/__test/idle', async (c) => { const waiting = await s.store.read((tx) => tx.count('_outbox', { state: 'waiting' })); return c.json({ idle: !s.busy.count && !waiting, waitingFor: [...(s.busy.count ? ['calls'] : []), ...(waiting ? ['messages'] : [])] }); });
}

const messages = async (s: Server, user?: string) => (await s.store.read((tx) => tx.list('_outbox', { where: user ? { to: user } : {}, order: ['at'] }))).rows;

export function demoRoutes(s: Server): void {
  s.hono.post('/__demo/reset', async (c) => {
    const { set = 'typical' } = await body<{ set?: DemoSetName }>(c);
    if (!SETS.includes(set)) return bad(c, `set is one of ${SETS.join(', ')}`);
    try { return c.json({ ok: true, data: await s.load({ base: set }) }); } catch (error) { return bad(c, error); }
  });
  /** new demo rows into running data: the user's own rows stay */
  s.hono.post('/__demo/merge', async (c) => {
    const { set = 'typical' } = await body<{ set?: DemoSetName }>(c);
    if (!SETS.includes(set)) return bad(c, `set is one of ${SETS.join(', ')}`);
    try { return c.json({ ok: true, ...(await mergeDemo(s.generated, s.store, set, s.clock.now())) }); } catch (error) { return bad(c, error); }
  });
  s.hono.get('/__demo/users', async (c) => c.json(await s.store.read((tx) => s.people.all(tx))));
  s.hono.get('/__demo/messages', async (c) => c.json(await messages(s, c.req.query('user'))));
}
