import { mkdir, mkdtemp, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { exitOf, nextOpen, nextYes, yesAbout } from '../../../src/cli/drive.ts';
import { createInterrupt } from '../../../src/cli/interrupt.ts';
import { plain } from '../../../src/cli/live-lines.ts';
import { run } from '../../../src/cli/run.ts';
import type { HarnessConfig, IntakeReport } from '../../../src/contracts/index.ts';
import { exists } from '../../../src/core/index.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

const config = { live: false, settings: { preview: { port: 5290 }, tests: { min_pass_share: null }, intake: { allow_unverified_hash: false } } } as unknown as HarnessConfig;
let dir = '';
let lines: string[] = [];
let demo: Awaited<ReturnType<typeof demoBuild>>;
let result: IntakeReport['result'] = 'ready';
let ctx: CliContext;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'cli-'));
  lines = [];
  demo = await demoBuild(join(dir, 'builds'), { config });
  await mkdir(join(dir, 'book'));
  await writeFile(join(dir, 'book', 'records.json'), JSON.stringify({ meta: { name: 'Morning Bread' } }));
  const report = (): IntakeReport => ({ result, blockers: result === 'blocked' ? [{ id: 'B3', level: 'block', verdict: 'did-not-run', say: 'Not the book you approved.', do: 'Print it again.' }] : [], questions: [], warnings: [], info: [], not_built: [], guessed: [], estimate: { cost_micro_usd: 0, minutes: 1, note: '' } });
  ctx = {
    out: (l) => lines.push(l), err: (l) => lines.push(l), env: {}, buildsDir: join(dir, 'builds'), loadConfig: async () => config, ask: async () => null, openUrl: async () => {}, onInterrupt: () => () => {}, exitNow: () => {},
    compose: async () => ({ ...demo, web: async () => ({ url: '', stop: async () => {} }), intake: async () => ({ report: report(), model: null, bookHash: '' }), close: async () => {} }) as Harness,
  };
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('exit numbers', () => {
  it('check gives 0 for ready and 2 for blocked, and says practice mode', async () => {
    result = 'ready';
    expect(await run(['check', join(dir, 'book')], ctx)).toBe(0);
    expect(lines.join('\n')).toContain('no real AI, no cost');
    result = 'blocked';
    expect(await run(['check', join(dir, 'book')], ctx)).toBe(2);
    expect(lines.join('\n')).toContain('B3 (did not run)');
  });
  it('wrong commands, options, versions and apps give 5', async () => {
    for (const argv of [['bild'], ['check'], ['status', 'demo', '--port', '3'], ['restore', 'demo', '3'], ['wish', 'demo', 'a', 'b'], ['resume', 'demo', '--port', 'x'], ['status', 'nope'], ['status', '../x']]) {
      expect(await run(argv, ctx), argv.join(' ')).toBe(5);
    }
  });
  it('a country or currency that does not exist is refused, before it gets into an app', async () => {
    result = 'ready';
    for (const [option, value, say] of [['--country', 'XX', 'no country with the code XX'], ['--country', 'uk', 'no country with the code UK'], ['--currency', 'INX', 'no currency with the code INX']] as const) {
      expect(await run(['check', join(dir, 'book'), option, value], ctx)).toBe(5);
      expect(lines.join('\n')).toContain(say);
    }
    expect(await run(['check', join(dir, 'book'), '--country', 'gb', '--currency', 'gbp'], ctx)).toBe(0);
  });
  it('help gives 0, a waiting build 3, a paused one 4', async () => {
    expect(await run([], ctx)).toBe(0);
    demo.snapshot.build.status = 'needs_user';
    expect(exitOf(demo.snapshot)).toBe(3);
    demo.snapshot.build.status = 'paused';
    expect(exitOf(demo.snapshot)).toBe(4);
  });
});

it('Ctrl+C once pauses, twice stops, a third time does nothing more', () => {
  const did: string[] = [];
  const press = createInterrupt({ pause: async () => did.push('pause'), stopNow: () => did.push('stop'), say: () => {} });
  press(); expect(did).toEqual(['pause']);
  press(); press(); expect(did).toEqual(['pause', 'stop']);
});

it('--answers yes approves only what waits, and takes the recommended option', () => {
  const s = demo.snapshot;
  expect(nextYes(s)).toBeNull();
  s.questions.push({ id: 'held:chg_1:1', task: null, text: '?', options: ['Try again', 'Drop it'], answer: null, asked: '', answered: null });
  expect(nextYes(s)).toBeNull(); // a change on hold waits for a person
  Object.assign(s.build, { phase: '6', status: 'needs_user' });
  expect(nextYes(s)).toEqual({ do: 'build-backend' });
  expect(nextOpen(s)).toBeNull(); // answering the rest of the open questions never starts a step by itself
  s.questions.push({ id: 'q', task: null, text: '?', options: ['A', 'B'], answer: null, asked: '', answered: null });
  expect(nextYes(s)).toEqual({ do: 'answer', question: 'q', text: 'A' });
  expect(nextOpen(s)).toEqual({ do: 'answer', question: 'q', text: 'A' });
});

it('a task tried again counts as the same question, so a yes cannot go round for ever', () => {
  const task = (id: string) => ({ id, title: 'Improving the kit', role: 'fixer' as const, status: 'needs_user' as const, step: '', cost_micro_usd: 0 });
  const question = (id: string, of: string) => ({ id, task: of, text: '?', options: ['Try again', 'Stop'], answer: null, asked: '', answered: null });
  const s = { ...demo.snapshot, tasks: [task('tsk_1'), task('tsk_2')], questions: [question('q1', 'tsk_1'), question('q2', 'tsk_2')] };
  expect(yesAbout(s, { do: 'answer', question: 'q1', text: 'Try again' })).toBe(yesAbout(s, { do: 'answer', question: 'q2', text: 'Try again' }));
  expect(yesAbout(s, { do: 'build-backend' })).toBe('build-backend');
});

it('clean removes only finished work, and nothing without a yes', async () => {
  for (const name of ['work/tsk_open', 'work/tsk_done', 'data/v1', 'live', 'previews/a', 'previews/b', 'previews/c']) await mkdir(join(demo.paths.root, name), { recursive: true });
  for (const [name, at] of [['a', 1], ['b', 2], ['c', 3]] as const) await utimes(join(demo.paths.root, 'previews', name), at, at);
  await symlink(join(demo.paths.root, 'previews', 'a'), demo.paths.preview); // the oldest one is the one in use
  await mkdir(join(demo.paths.state, 'tasks'), { recursive: true });
  await writeFile(join(demo.paths.state, 'tasks', 'a.json'), JSON.stringify({ status: 'pending', copy: join(demo.paths.work, 'tsk_open') }));
  expect(await run(['clean', 'demo'], ctx)).toBe(0);
  expect(await exists(join(demo.paths.work, 'tsk_done'))).toBe(true);
  expect(await run(['clean', 'demo', '--yes'], ctx)).toBe(0);
  expect(await exists(join(demo.paths.work, 'tsk_done'))).toBe(false);
  for (const name of ['work/tsk_open', 'data/v1', 'live', 'previews/a', 'preview']) expect(await exists(join(demo.paths.root, name)), name).toBe(true);
});

it('app text cannot send control codes to the terminal', () => {
  expect(plain('a\u001b[31mred\nb')).toBe('a [31mred b');
});

it('an unattended run leaves a question that came back too often open and goes on with the others', async () => {
  const s = demo.snapshot;
  s.build.status = 'needs_user';
  const ask = (id: string) => s.questions.push({ id, task: null, text: '?', options: ['Try again', 'Stop'], answer: null, asked: '', answered: null });
  let n = 0;
  demo.conductor.start = async () => {
    if ((n += 1) <= 3) ask(`job:build:${n}`);
    if (n === 3) ask('examples');
    if (n > 3) s.build.status = 'finished'; // the other answer let the rest go on to the end
  };
  await run(['resume', 'demo', '--no-web', '--answers', 'yes'], ctx);
  expect(demo.acts.flatMap((a) => (a.do === 'answer' ? [a.question] : []))).toEqual(['job:build:1', 'job:build:2', 'examples']);
});

it('an unattended run does not say "try again" for ever', async () => {
  const s = demo.snapshot;
  s.build.status = 'needs_user';
  let n = 0;
  demo.conductor.start = async () => { s.questions.push({ id: `job:build:${n += 1}`, task: null, text: 'It failed.', options: ['Try again', 'Stop'], answer: null, asked: '', answered: null }); };
  expect(await run(['resume', 'demo', '--no-web', '--answers', 'yes'], ctx)).toBe(3);
  expect(demo.acts.filter((a) => a.do === 'answer')).toHaveLength(2);
});

it('a wish that is refused gives 6 and says why', async () => {
  demo.conductor.act = async () => ({ ok: false, say: 'Your app is still being built.' });
  expect(await run(['wish', 'demo', 'bigger'], ctx)).toBe(6);
  expect(lines.join('\n')).toContain('still being built');
});
