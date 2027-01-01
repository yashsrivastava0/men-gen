/** `resume <app> --move-over`: the operator's yes to going on with the builder of today (design 4.14). */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import type { HarnessConfig } from '../../../src/contracts/index.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

it('asks to move over before it resumes, and without the flag it does not', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'move-'));
  const config = { live: false, settings: { preview: { port: 5290 }, tests: { min_pass_share: null }, intake: { allow_unverified_hash: false } } } as unknown as HarnessConfig;
  const demo = await demoBuild(join(dir, 'builds'), { config });
  const lines: string[] = [];
  const ctx: CliContext = {
    out: (l) => lines.push(l), err: (l) => lines.push(l), env: {}, buildsDir: join(dir, 'builds'), loadConfig: async () => config, ask: async () => null, openUrl: async () => {}, onInterrupt: () => () => {}, exitNow: () => {},
    compose: async () => ({ ...demo, web: async () => ({ url: '', stop: async () => {} }), close: async () => {} }) as unknown as Harness,
  };
  try {
    await run(['resume', 'demo', '--no-web'], ctx);
    expect(demo.acts.map((a) => a.do)).toEqual(['resume']);
    demo.acts.length = 0;
    lines.length = 0;
    const said = (await demo.conductor.act({ do: 'move-over' })).say;
    demo.acts.length = 0;
    const { act } = demo.conductor;
    demo.conductor.act = async (a) => { // the builder finds the change first, and says what to type to who has just typed it
      if (a.do === 'move-over') demo.state.emit('build.changed', { status: 'paused', because: 'The builder was updated. Resume with --move-over.' });
      return act(a);
    };
    await run(['resume', 'demo', '--no-web', '--move-over'], ctx);
    expect(demo.acts.map((a) => a.do).slice(0, 2)).toEqual(['move-over', 'resume']);
    // one answer for the two: "already running" after a move, or the same refusal twice, would read as a fault
    expect(lines.filter((l) => l === said)).toHaveLength(1);
    expect(lines.join('\n')).not.toContain('with --move-over');
    expect(lines.indexOf(said)).toBe(lines.indexOf('Moving this build over to the builder of today. The checks take about a minute.') + 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
