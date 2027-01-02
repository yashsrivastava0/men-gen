/** Phase 7 after a pause: the tables a process handed in before it ended are not made and tested a second time. The real migration. */
import { cp, mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { migrate } from '../../../src/backend/migrate.ts';
import { backendPart, type JoinDeps } from '../../../src/compose/backend-join.ts';
import type { AppModel, TaskRecord, Verdict } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { referenceModel } from '../checks/model.ts';

async function app() {
  const root = await mkdtemp(join(tmpdir(), 'tables-'));
  const paths = { ...buildPaths(root, 'app'), libraries: join(root, 'libraries') };
  await mkdir(join(paths.libraries, '@electric-sql', 'pglite'), { recursive: true });
  await mkdir(paths.live, { recursive: true });
  const tasks = new Map<string, TaskRecord>();
  const at = { model: referenceModel(), verdict: 'pass' as Verdict, submitted: [] as string[] };
  const part = backendPart({
    paths,
    state: { tasks: () => [...tasks.values()], task: (id: string) => tasks.get(id)!, saveTask: async (t: TaskRecord) => void tasks.set(t.id, t), faults: () => [] } as never,
    workspace: { makeCopy: async () => { const to = await mkdtemp(join(tmpdir(), 'copy-')); await cp(paths.live, to, { recursive: true }); return to; }, head: async () => 'c' } as never,
    models: { load: async () => at.model } as never,
    gate: {
      submit: async (id: string) => {
        at.submitted.push(id);
        const task = tasks.get(id)!;
        if (at.verdict === 'pass') {
          if (task.copy) await cp(task.copy, paths.live, { recursive: true });
          tasks.set(id, { ...task, status: 'done' });
        }
        return { verdict: at.verdict, text: '', faults: [], commit: 'c' };
      },
    } as never,
    backend: { migrate } as never,
    newTask: async (t) => { const made = { id: `tsk_${tasks.size + 1}`, ...t } as TaskRecord; tasks.set(made.id, made); return made; },
  } satisfies Partial<JoinDeps> as unknown as JoinDeps);
  return { part, tasks, at };
}

it('published before the process ended: they are taken as they are', async () => {
  const { part, tasks, at } = await app();
  expect(await part.ready()).toMatchObject({ ok: true });
  expect(await part.ready()).toMatchObject({ ok: true }); // the process ended before phase 7 could note the first
  expect([tasks.size, at.submitted]).toEqual([1, ['tsk_1']]);
});

it('still at the gate when the process ended: that one is waited for', async () => {
  const { part, tasks, at } = await app();
  at.verdict = 'did-not-run';
  await part.ready();
  tasks.set('tsk_1', { ...tasks.get('tsk_1')!, status: 'publishing' });
  at.verdict = 'pass';
  expect(await part.ready()).toMatchObject({ ok: true });
  expect([tasks.size, at.submitted, tasks.get('tsk_1')!.status]).toEqual([1, ['tsk_1', 'tsk_1'], 'done']);
});

it('made again when the app has other things now, and when the gate refused them', async () => {
  const { part, tasks, at } = await app();
  await part.ready();
  const model: AppModel = structuredClone(at.model);
  const [thing] = Object.values(model.things);
  thing!.fields['colour_mark'] = { ...Object.values(thing!.fields).find((f) => f.type === 'text')!, required: false };
  thing!.field_order.push('colour_mark');
  at.model = model;
  at.verdict = 'did-not-run';
  expect(await part.ready()).toMatchObject({ ok: false });
  at.verdict = 'pass';
  expect(await part.ready()).toMatchObject({ ok: true });
  expect([tasks.size, [...tasks.values()].map((t) => t.status)]).toEqual([3, ['done', 'failed', 'done']]);
});
