/** A two-table app made by hand: people with a role and their tasks. */
import { z } from 'zod';
import { load } from './load.ts';

const f = (type: string, more = {}) => ({ type, required: false, many: false, choices: [], refersTo: '', ...more });
const table = (thing: string, fields: object, more = {}) => ({ thing, fields: { id: f('id', { required: true }), ...fields }, unique: [], onDelete: 'refuse', states: [], startState: '', ...more });
const call = (name: string, method: string, path: string, more = {}) => ({ name, id: name, method, path, pathFields: [], area: 'a', signIn: true, roles: ['Owner', 'helper'], writes: method !== 'GET', repeat: 'none', keyField: '', timeLimitMs: 10000, live: false, refreshMs: 0, reloads: [], errors: {}, ...more });
const task = z.object({ id: z.string(), title: z.string(), owner: z.string() });

export const tables = {
  Person: table('Person', { name: f('text', { required: true }), role: f('choice', { choices: ['owner', 'helper', 'guest'], required: true }), mail_on: f('yes_no') }),
  Task: table('Task', { title: f('text', { required: true }), owner: f('reference', { refersTo: 'Person', required: true }), due_on: f('date'), at: f('moment') }),
};
type Args = { input: Record<string, never>; me: { userId: string }; tx: Record<string, (...a: unknown[]) => Promise<never>>; now: string; fail: (...a: unknown[]) => never; send: Record<string, (...a: unknown[]) => Promise<never>>; later: (o: object) => Promise<void> };
const handler = (run: (a: Args) => Promise<unknown>, isStub = false, jobs = {}) => async () => ({ default: { callName: '', isStub, run }, jobs });

export const generated = {
  app: { name: 'Tiny', slug: 'tiny', scheme: 'tiny', languages: ['en'], currency: null, country: null, storyDay: '2026-01-01', modelVersion: 1, standIn: true },
  calls: {
    getTask: call('getTask', 'GET', '/tasks/{task_id}'),
    countTasks: call('countTasks', 'GET', '/tasks/count'),
    sneakyRead: call('sneakyRead', 'GET', '/sneaky'),
    addTask: call('addTask', 'POST', '/tasks', { repeat: 'key', keyField: 'save_key', roles: ['Owner'], errors: { tasks_full: 409 } }),
    badAnswer: call('badAnswer', 'POST', '/bad'),
    tryCode: call('tryCode', 'POST', '/code', { signIn: false }),
    notBuilt: call('notBuilt', 'POST', '/not-built'),
    remind: call('remind', 'POST', '/remind'),
  },
  inputs: {
    getTask: z.strictObject({ task_id: z.string() }), countTasks: z.strictObject({ least: z.number().optional() }), sneakyRead: z.object({}), badAnswer: z.object({}), notBuilt: z.object({}), remind: z.object({}),
    addTask: z.strictObject({ title: z.string().min(1), save_key: z.string() }), tryCode: z.object({ digits: z.string() }),
  },
  outputs: { getTask: z.object({ task }), countTasks: z.object({ count: z.number(), least: z.number() }), addTask: z.object({ task }), badAnswer: z.object({ n: z.number() }) },
  handlers: {
    getTask: handler(async ({ input, me, tx, fail }) => { const t = await tx.get!('Task', input.task_id) as { owner: string } | null; return !t || t.owner !== me.userId ? fail('not_found') : { task: t }; }),
    countTasks: handler(async ({ input, tx }) => ({ count: await tx.count!('Task'), least: input.least ?? 0 })),
    sneakyRead: handler(async ({ tx, me }) => { await tx.add!('Task', { title: 'x', owner: me.userId }); }),
    addTask: handler(async ({ input, me, tx, now, send, fail }) => {
      if (input.title === 'full') return fail('tasks_full', { most: 3 });
      const t = await tx.add!('Task', { title: input.title, owner: me.userId, at: now });
      await send.mail!({ to: 'a@example.com', text: 'new task' });
      return { task: t };
    }),
    badAnswer: handler(async ({ tx, me }) => { await tx.add!('Task', { title: 'must not stay', owner: me.userId }); return { n: 'text' }; }),
    tryCode: handler(async ({ tx, fail }) => { await tx.add!('Task', { id: 'counted', title: 'try', owner: 'anna' }); return fail('wrong_sign_in', null, { keep: true }); }),
    notBuilt: handler(async () => ({}), true),
    remind: handler(async ({ later, me }) => later({ key: 'k', at: '2027-01-02T09:00:00Z', job: 'ring', values: { who: me.userId } }), false, {
      ring: async ({ tx, now, values }: Args & { values: { who: string } }) => { await tx.add!('Task', { id: 'rung', title: 'rung', owner: values.who, at: now }); },
    }),
  },
  tables, shapeVersion: 1,
  demoSets: { typical: [{ thing: 'Person', values: { id: 'anna', name: 'Anna', role: 'owner' } }, { thing: 'Person', values: { id: 'ben', name: 'Ben', role: 'guest' } }, { thing: 'Task', values: { id: 't1', title: 'First', owner: 'anna', due_on: '@day+3', at: '@moment-1T18:40' } }], full: [], broken: [], empty: [] },
};

export async function tinyServer(mode = 'test', more: object = {}, folder = '') {
  const { openMemoryStore } = await load('store/memory/index');
  const { createApp } = await load('app');
  const { createLog } = await load('log');
  const store = await openMemoryStore({ tables, shapeVersion: 1, appId: 'tiny', appVersion: 'v1', folder });
  const server = createApp({ generated, store, mode, log: createLog({ file: '', build: 'b', version: 'v1', quiet: true }), version: 'v1', ...more });
  await server.start('typical');
  const ask = async (method: string, path: string, body?: unknown, user = 'anna', headers: Record<string, string> = {}) => {
    const r = await server.hono.request(`http://localhost${path}`, { method, headers: { 'x-mde-user': user, ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await r.text();
    return { status: r.status as number, text, json: text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : null };
  };
  return { server, store, ask };
}
