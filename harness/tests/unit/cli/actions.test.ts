/** `approve`, `answer` and `backend`: what the page's buttons do, from the command line. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { demoBuild } from '../../../scripts/demo-build.ts';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import { notePage } from '../../../src/cli/running.ts';
import type { HarnessConfig, QuestionRecord } from '../../../src/contracts/index.ts';
import { loadConfig } from '../../../src/config/index.ts';
import { createWeb } from '../../../src/web/index.ts';

let dir = '';
let lines: string[] = [];
let composed = 0;
let demo: Awaited<ReturnType<typeof demoBuild>>;
let ctx: CliContext;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'press-'));
  lines = [];
  composed = 0;
  const config = await loadConfig({ env: {} }) as HarnessConfig;
  demo = await demoBuild(join(dir, 'builds'), { config });
  demo.snapshot.build.status = 'needs_user';
  ctx = {
    out: (l) => lines.push(l), err: (l) => lines.push(l), env: {}, buildsDir: join(dir, 'builds'), loadConfig: async () => config, ask: async () => null, openUrl: async () => {}, onInterrupt: () => () => {}, exitNow: () => {},
    compose: async () => (composed += 1, { ...demo, web: async () => ({ url: '', stop: async () => {} }), close: async () => {} }) as unknown as Harness,
  };
});
afterEach(() => rm(dir, { recursive: true, force: true }));

const ask = (id: string, options: string[], task: string | null = null): QuestionRecord => ({ id, task, text: `About ${id}?`, options, answer: null, asked: '', answered: null });
const PREVIEW1 = ['Approve and build the backend', 'I want changes'];
const open = (phase: 'preview1' | '6' | 'preview2', ...questions: QuestionRecord[]) => {
  demo.snapshot.build.phase = phase;
  demo.snapshot.questions = questions;
};
const said = () => lines.join('\n');

describe('approve', () => {
  it('says yes to the preview that is asked: the first builds the backend, the second approves', async () => {
    open('preview1', ask('preview1', PREVIEW1));
    expect(await run(['approve', 'demo'], ctx)).toBe(3); // it waits for a person again
    open('preview2', ask('preview2:1', ['Approve', 'I want changes']));
    await run(['approve', 'demo', 'preview2'], ctx);
    expect(demo.acts).toEqual([{ do: 'build-backend' }, { do: 'approve', what: 'preview2' }]);
  });
  it('never approves a preview that nobody was shown', async () => {
    open('preview1', ask('preview1', PREVIEW1));
    expect(await run(['approve', 'demo', 'preview2'], ctx)).toBe(6);
    expect(said()).toContain('The second preview is not waiting for your yes.');
    open('preview1');
    expect(await run(['approve', 'demo'], ctx)).toBe(6);
    expect(demo.acts).toEqual([]);
  });
  it('gives no yes to a card that only the work after the command would show', async () => {
    open('preview1');
    demo.conductor.start = async () => open('preview2', ask('preview2', ['Approve', 'I want changes'])); // an interrupted build
    expect(await run(['approve', 'demo'], ctx)).toBe(6);
    expect(demo.acts).toEqual([]);
  });
  it('takes the yes to the first preview in phase 6, where its card may be closed', async () => {
    open('6');
    await run(['approve', 'demo', 'preview1'], ctx);
    expect(demo.acts).toEqual([{ do: 'build-backend' }]);
  });
  it('gives 5 for a word that is no card', async () => {
    expect(await run(['approve', 'demo', 'all'], ctx)).toBe(5);
  });
});

describe('answer', () => {
  it('answers the one open question by number or words; a card shown twice is one question', async () => {
    open('preview1', ask('preview1', PREVIEW1), ask('preview1:1', PREVIEW1));
    await run(['answer', 'demo', '2'], ctx);
    expect(demo.acts).toEqual([{ do: 'answer', question: 'preview1:1', text: 'I want changes' }]);
    demo.acts.length = 0;
    open('preview1', ask('preview1', PREVIEW1));
    await run(['answer', 'demo', 'approve AND build the backend'], ctx);
    expect(demo.acts).toEqual([{ do: 'answer', question: 'preview1', text: 'Approve and build the backend' }]);
  });
  it('asks which one when two are open, and takes --question', async () => {
    open('preview1', ask('task:tsk_1', ['Try again', 'Stop']), ask('tsk_2.q1', [], 'tsk_2'));
    expect(await run(['answer', 'demo', 'Stop'], ctx)).toBe(6);
    expect(said()).toContain('task:tsk_1');
    expect(said()).toContain('tsk_2.q1');
    await run(['answer', 'demo', 'Blue, please', '--question', 'tsk_2.q1'], ctx);
    await run(['answer', 'demo', 'stop', '--question', 'task:tsk_1'], ctx);
    expect(demo.acts).toEqual([{ do: 'answer', question: 'tsk_2.q1', text: 'Blue, please' }, { do: 'answer', question: 'task:tsk_1', text: 'Stop' }]);
  });
  it('the words of an option that only one question offers need no --question; a number does', async () => {
    open('preview1', ask('preview1', ['Approve and build the backend', 'I want changes']), ask('q_chg_1', ['How it looks', 'What it says']));
    expect(await run(['answer', 'demo', '1'], ctx)).toBe(6);
    await run(['answer', 'demo', 'how it looks'], ctx);
    expect(demo.acts).toEqual([{ do: 'answer', question: 'q_chg_1', text: 'How it looks' }]);
  });
  it('does not let a loose text use up a card that needs one of its options', async () => {
    open('preview1', ask('preview1', PREVIEW1));
    expect(await run(['answer', 'demo', 'make the letters bigger'], ctx)).toBe(6);
    expect(said()).toContain('wish demo');
    open('preview1', ask('job:backend-join:1', ['Try again', 'Stop']));
    expect(await run(['answer', 'demo', 'yes please'], ctx)).toBe(6);
    open('preview1');
    expect(await run(['answer', 'demo', 'x'], ctx)).toBe(6);
    expect(demo.acts).toEqual([]);
    // a change's own question takes the person's words, like the box on the page
    open('preview1', ask('q_chg_1', ['On the list', 'On the detail page']));
    await run(['answer', 'demo', 'in both places'], ctx);
    expect(demo.acts).toEqual([{ do: 'answer', question: 'q_chg_1', text: 'in both places' }]);
  });
});

describe('backend', () => {
  it('presses "Build backend"', async () => {
    open('6');
    await run(['backend', 'demo'], ctx);
    expect(demo.acts).toEqual([{ do: 'build-backend' }]);
  });
  it('talks to the harness that already has the build open, and opens no second one', async () => {
    const page = await createWeb({ ...demo, port: 0 });
    const forget = await notePage(demo.paths, page.url);
    try {
      open('preview1', ask('preview1', PREVIEW1));
      expect(await run(['approve', 'demo'], ctx)).toBe(0);
      expect(await run(['answer', 'demo', '2'], ctx)).toBe(0);
      expect(await run(['backend', 'demo'], ctx)).toBe(0);
      expect([composed, demo.acts.map((a) => a.do)]).toEqual([0, ['build-backend', 'answer', 'build-backend']]);
    } finally {
      await forget();
      await page.stop();
    }
  });
});

it('status names each open question, so that answer can', async () => {
  open('preview1', ask('task:tsk_1', ['Try again', 'Stop']));
  await run(['status', 'demo'], ctx);
  expect(said()).toContain('[task:tsk_1]');
});
