/** The whole harness put together: the servers start with the run, what is missing is said, extra skills reach their job only. */
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { composeHarness } from '../../../src/compose/index.ts';
import type { BuildRecord, RoleName, TaskRecord } from '../../../src/contracts/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { sampleModel, sampleNames } from '../intake/samples.ts';
import { FAKE, running } from './fake.ts';

const BOOK = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');
let dir = '';
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'compose-plugins-')); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe('plug-ins and extra skills in the composed harness', () => {
  it('start when the run starts, are said when missing, reach their role only, and end with the harness', async () => {
    const node = JSON.stringify(process.execPath);
    const script = JSON.stringify(FAKE);
    await writeFile(join(dir, 'over.yaml'), [
      'plugins:',
      `  fake: {command: [${node}, ${script}], jobs: [fixer], tools: [echo, pid, gone]}`,
      `  broken: {command: [${node}, ${script}, dead], jobs: [fixer], tools: [echo]}`,
      'skills: {screen: [write-rules]}',
    ].join('\n'));
    const told: string[] = [];
    const harness = await composeHarness({ // LLM_MODE said aloud, so a .env can never make a test live
      buildsDir: dir, app: 'demo', env: { LLM_MODE: 'practice', PATH: process.env['PATH'], HOME: process.env['HOME'] },
      settingsFile: join(dir, 'over.yaml'), tell: (line) => void told.push(line),
    });
    const now = new Date().toISOString();
    await harness.state.saveBuild({ // a paused build: a run starts, finds nothing to do and rests
      id: 'bld_1', app: 'demo', name: 'Demo', phase: '0', status: 'paused', paused_because: 'test', book_dir: BOOK, book_hash: '', app_version: 'v0', shared_revision: 0,
      answers: {}, approvals: { examples: null, preview1: null, preview2: null }, store: 'memory', versions: { harness: '0.1.0', runtime: '0.1.0', template: '0.1.0', node: '24' }, created: now, updated: now,
    } as BuildRecord);
    const task = { id: 'tsk_1', role: 'fixer', phase: '5', copy: dir, attempt: 1, priority: 1, files: [], tries: {}, brief: {}, lease: [], depends_on: [], status: 'pending' } as unknown as TaskRecord;
    const toolsOf = (role: RoleName) => harness.parts.toolbox.toolsFor(roleOf(role), task);
    expect(toolsOf('fixer').filter((t) => t.name.includes('__'))).toEqual([]); // nothing runs before a run does
    expect(told).toEqual([]);

    await harness.conductor.start();

    expect(told).toHaveLength(2);
    expect(told[0]).toContain('The plug-in "broken" did not start: it ended with code 1');
    expect(told[1]).toContain('The plug-in "fake" has no tool "gone"');
    await harness.state.saveTask(task);
    const names = toolsOf('fixer').map((t) => t.name);
    expect(names.slice(-2)).toEqual(['fake__echo', 'fake__pid']);
    expect(toolsOf('screen').some((t) => t.name.includes('__'))).toBe(false);
    const call = { signal: new AbortController().signal, task };
    const pid = Number((await toolsOf('fixer').find((t) => t.name === 'fake__pid')!.run({}, call)).text.split('\n')[1]);
    expect(running(pid)).toBe(true);

    // the extra skill is in the screen worker's role text and in nobody else's
    const model = await sampleModel(sampleNames[0]!);
    for (const file of ['runtime/api-sheet.txt', 'frontend/base/api.txt']) {
      await mkdir(join(harness.paths.live, file, '..'), { recursive: true });
      if (existsSync(join(harness.paths.template, file))) await cp(join(harness.paths.template, file), join(harness.paths.live, file));
    }
    const roleText = async (role: RoleName): Promise<string> => {
      const screen = Object.keys(model.screens).sort()[0]!;
      const full = { ...task, role, screen, screens: [], group: null, area: null, change: null, title: 'A task', used: { turns: 0, active_ms: 0, cost_micro_usd: 0 } } as TaskRecord;
      return (await harness.parts.context.build(full, { appDir: harness.paths.live, model, notes: [] })).system[1]!;
    };
    expect(await roleText('screen')).toContain('# Skill: write-rules');
    expect(await roleText('reviewer')).not.toContain('# Skill: write-rules');
    expect(roleOf('screen').skills).not.toContain('write-rules'); // the role itself is as it was

    await harness.close();
    expect(running(pid)).toBe(false);
    const log = (await readFile(join(harness.paths.logs, 'build.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l) as Record<string, unknown>);
    expect(log.filter((l) => l['what'] === 'plug-in').map((l) => [l['kind'], l['result'], l['plugin'], l['say']])).toEqual([
      ['process', 'did-not-run', 'broken', told[0]], ['process', 'did-not-run', 'fake', told[1]],
    ]);
  });
});
