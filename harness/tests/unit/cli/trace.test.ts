/** `trace` and `eval` over the files of a small saved build, and `--settings` / `--max-usd` on their way to compose. */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CliContext, RunOverrides } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';

let dir = '';
let out: string[] = [];
let overrides: RunOverrides[] = [];
let ctx: CliContext;

const task = (id: string, role: string, screen: string | null, status: string, more: object = {}) => ({
  id, role, screen, status, kind: role === 'screen' ? 'screen' : role, title: `Making ${screen ?? role}`, step: status, area: null,
  done_failures: 0, restarts: 0, used: { turns: 3, active_ms: 90_000, cost_micro_usd: 30_000 }, conversations: [`cnv_${id}`], brief: {}, outcome: null, created: `2027-01-01T0${id.at(-1)}:00:00.000Z`, ...more,
});
const spend = (t: string, job: string, model: string, cost: number) => ({ task: t, conversation: `cnv_${t}`, job, model, vendor: model.startsWith('claude') ? 'anthropic' : 'google', input: 1000, output: 200, cache_read: 3000, cache_write: 0, cost_micro_usd: cost, ok: true });
const json = async (file: string, value: unknown): Promise<void> => {
  await mkdir(join(file, '..'), { recursive: true });
  await writeFile(file, Array.isArray(value) && file.endsWith('.jsonl') ? value.map((v) => JSON.stringify(v)).join('\n') + '\n' : JSON.stringify(value));
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'trace-'));
  out = [];
  overrides = [];
  const app = join(dir, 'gym');
  await json(join(app, 'state', 'build.json'), { app: 'gym', phase: '4', status: 'paused', paused_because: 'The budget is used up.' });
  await json(join(app, 'state', 'tasks', 'tsk_1.json'), task('tsk_1', 'screen', 'SCR-001', 'done', { outcome: { kind: 'done', say: 'Finished.', notes: null } }));
  await json(join(app, 'state', 'tasks', 'tsk_2.json'), task('tsk_2', 'screen', 'SCR-002', 'placeholder', { done_failures: 3 }));
  await json(join(app, 'live', 'shared', 'model', 'screens', 'SCR-001.json'), { id: 'SCR-001', title: 'Today' });
  await json(join(app, 'live', 'shared', 'model', 'screens', 'SCR-002.json'), { id: 'SCR-002', title: 'Book' });
  await json(join(app, 'live', 'shared', 'model', 'screens', 'SCR-003.json'), { id: 'SCR-003', title: 'Me' });
  await json(join(app, 'state', 'ledger.jsonl'), [spend('tsk_1', 'screen', 'claude-haiku-5-5', 40_000), spend('tsk_2', 'screen', 'gemini-x', 2_000)]);
  await json(join(app, 'logs', 'build.jsonl'), [
    { ts: '2027-01-01T01:00:00.000Z', phase: '4', kind: 'tool', result: 'ok', tool: 'read', task: 'tsk_1' },
    { ts: '2027-01-01T01:05:00.000Z', phase: '4', kind: 'decision', result: 'fail', what: 'worker ended', task: 'tsk_2', end: 'stalled', why: 'No progress for 16 turns.' },
  ]);
  await json(join(app, 'state', 'findings.json'), [{ id: 'f1', weight: 'hurts', status: 'open' }]);
  await json(join(app, 'state', 'transcripts', 'cnv_tsk_2.jsonl'), [
    { at: '2027-01-01T01:00:01.000Z', message: { role: 'system', content: [{ type: 'text', text: 'the sheet' }] } },
    { at: '2027-01-01T01:00:02.000Z', message: { role: 'user', content: 'your task' } },
    { at: '2027-01-01T01:00:03.000Z', message: { role: 'assistant', content: [{ type: 'text', text: 'Writing it.' }, { type: 'toolCall', id: 'a', name: 'write', arguments: { path: 'x.tsx', content: 'y'.repeat(500) } }] } },
    { at: '2027-01-01T01:00:04.000Z', message: { role: 'toolResult', toolCallId: 'a', toolName: 'write', isError: true, content: [{ type: 'text', text: 'error outside_lease: not yours' }] } },
  ]);
  ctx = {
    out: (l) => out.push(l), err: (l) => out.push(l), env: {}, buildsDir: dir, loadConfig: async () => { throw new Error('not needed'); }, ask: async () => null,
    openUrl: async () => {}, onInterrupt: () => () => {}, exitNow: () => {},
    compose: async (o) => { overrides.push(o); throw new Error('stop here'); },
  };
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('trace', () => {
  it('shows the spend by vendor and job, and why a worker stopped', async () => {
    expect(await run(['trace', 'gym'], ctx)).toBe(0);
    const text = out.join('\n');
    expect(text).toContain('paused: The budget is used up.');
    expect(text).toContain('Spent USD 0.0420: anthropic USD 0.0400 (1 calls), google USD 0.0020 (1 calls)');
    expect(text).toContain('screen SCR-002 worker ended: stalled: No progress for 16 turns.');
    expect(text).not.toContain('read');
  });
  it('shows one task with its calls and what the failed ones were told', async () => {
    expect(await run(['trace', 'gym', 'SCR-002'], ctx)).toBe(0);
    const text = out.join('\n');
    expect(text).toContain('said: Writing it.');
    expect(text).toContain('write {"path":"x.tsx","content":"(500 chars)"}');
    expect(text).toContain('→ error outside_lease: not yours');
    expect(await run(['trace', 'gym', 'screen'], ctx)).toBe(0);
    expect(out.join('\n')).toContain('2 tasks match');
    expect(await run(['trace', 'gym', 'nothing'], ctx)).toBe(5);
  });
});

describe('eval', () => {
  it('writes the score card as JSON', async () => {
    expect(await run(['eval', 'gym'], ctx)).toBe(0);
    const card = JSON.parse(await readFile(join(dir, 'gym', 'logs', 'eval.json'), 'utf8'));
    expect(card.screens).toEqual({ total: 3, done: 1, placeholder: 1, by_state: { done: 1, placeholder: 1, 'not built': 1 } });
    expect(card.tries.failed_done).toBe(3);
    expect(card.review).toEqual({ findings: 1, by_status: { open: 1 }, by_weight: { hurts: 1 } });
    expect(card.cost.total_usd).toBe(0.042);
    expect(card.per_screen[0]).toMatchObject({ screen: 'SCR-001', state: 'done', cost_usd: 0.04, seconds: 90, tokens: { input: 1000, cached: 3000, output: 200 } });
    expect(JSON.parse(out.join('\n'))).toEqual(card);
  });
});

describe('--settings, --model and --max-usd', () => {
  it('reach compose with every command that may call a model', async () => {
    await run(['resume', 'gym', '--no-web', '--settings', 'free.yaml', '--max-usd', '1.50'], ctx);
    expect(overrides[0]).toMatchObject({ settingsFile: join(process.cwd(), 'free.yaml'), maxRunMicroUsd: 1_500_000 });
    await run(['resume', 'gym', '--no-web', '--model', 'muse-spark-1.3'], ctx);
    expect(overrides[1]).toMatchObject({ model: 'muse-spark-1.3' });
    expect(await run(['status', 'gym', '--model', 'muse-spark-1.3'], ctx)).toBe(5); // calls no model
    expect(await run(['resume', 'gym', '--max-usd', '0'], ctx)).toBe(5);
    expect(await run(['resume', 'gym', '--max-usd', 'ten'], ctx)).toBe(5);
    expect(await run(['status', 'gym', '--max-usd', '1'], ctx)).toBe(5);
  });
});
