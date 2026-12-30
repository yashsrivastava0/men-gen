/** The owner's pictures and taste rules, the harness's defaults (B12), `build --inputs`, and what reaches the art director. */
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CliContext, Harness, IntakeRequest } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths, canonicalJson, newId } from '../../../src/core/index.ts';
import { createContext } from '../../../src/context/index.ts';
import { runIntake } from '../../../src/intake/index.ts';
import { readInputs } from '../../../src/intake/inputs.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { config, machine } from './fakes.ts';

const BOX = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');
const MAX = 20_000_000;

let temp = '';
beforeAll(async () => { temp = await mkdtemp(join(tmpdir(), 'owner-inputs-')); });
afterAll(() => rm(temp, { recursive: true, force: true }));

async function folder(files: Record<string, string | Buffer>): Promise<string> {
  const dir = await mkdtemp(join(temp, 'folder-'));
  for (const [name, content] of Object.entries(files)) await writeFile(join(dir, name), content);
  return dir;
}
const target = () => join(temp, `target-${newId('bld')}`);
const standard = () => folder({ 'taste.txt': 'Always:\n- The default rule.\nNever:\n- The default sin.\n', 'standard.png': 'default picture' });
const about = (r: Awaited<ReturnType<typeof readInputs>>) => r.items.find((i) => i.id === 'inputs')!;

describe('defaults and the owner’s files', () => {
  it('with nothing given, the default rules and pictures are copied into the build and said to be defaults', async () => {
    const to = target();
    const read = await readInputs(undefined, to, MAX, await standard());
    expect(read.taste).toEqual({ always: ['The default rule.'], never: ['The default sin.'] });
    expect(read.pictures).toEqual(['standard.png']);
    expect((await readdir(to)).sort()).toEqual(['files.json', 'standard.png', 'taste.txt']);
    expect(about(read).say).toContain('default ones of the harness. Reference pictures: 0 of yours, 1 default');
    // the conductor reads the copy again: the same answer
    expect(await readInputs(to, to, MAX, await standard())).toEqual(read);
  });

  it('the owner’s rules replace the default rules, the owner’s pictures the default pictures', async () => {
    const defaults = await standard();
    const rules = await readInputs(await folder({ 'taste.md': '# Never\n- My sin.\n' }), target(), MAX, defaults);
    expect(rules.taste).toEqual({ always: [], never: ['My sin.'] });
    expect(rules.pictures).toEqual(['standard.png']);
    const pictures = await readInputs(await folder({ 'mine.png': 'x' }), target(), MAX, defaults);
    expect(pictures.pictures).toEqual(['mine.png']);
    expect(pictures.taste.always).toEqual(['The default rule.']);
    expect(about(pictures).say).toContain('Reference pictures: 1 of yours, 0 default');
  });

  it('a folder that was named and is not there blocks, and is not taken as nothing given', async () => {
    const read = await readInputs(join(temp, 'no-such-folder'), target(), MAX, await standard());
    expect(about(read)).toMatchObject({ level: 'block', verdict: 'fail' });
  });

  it('the harness ships taste rules of both kinds and no picture of anybody', async () => {
    const read = await readInputs(undefined, target(), MAX);
    expect(read.taste.always.length).toBeGreaterThan(3);
    expect(read.taste.never.length).toBeGreaterThan(3);
    expect(read.pictures).toEqual([]);
    expect(await readdir(join(HARNESS_ROOT, 'inputs'))).toEqual(['taste.txt']);
  });
});

function artDirection(): TaskRecord {
  return {
    id: newId('tsk'), build: newId('bld'), kind: 'art-direction', role: 'art-director', phase: '2a', title: 'Give the app its face', screen: null, screens: [], group: null, area: null,
    status: 'running', step: '', attempt: 1, priority: 0, place: 0, depends_on: [], lease: [], holds_lease: true, copy: null, files: [], model_ops: [], base_commit: null,
    seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 },
    degraded: [], retry_of: null, change: null, brief: {}, outcome: null, created: '', updated: '',
  };
}

/** Phase 0 as `build` and then the conductor run it, and what the art director is sent. */
async function artDirectorReads(inputsDir?: string) {
  const paths = buildPaths(join(temp, newId('bld')), 'app');
  const input = { bookDir: BOX, paths, config, answers: { country: null, currency: null }, allowUnverifiedHash: true };
  const first = await runIntake({ ...input, ...(inputsDir ? { inputsDir } : {}) }, machine);
  const again = await runIntake({ ...input, inputsDir: paths.inputs }, machine);
  expect(canonicalJson(again.model)).toBe(canonicalJson(first.model));
  await mkdir(paths.live, { recursive: true });
  const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
  return context.build(artDirection(), { appDir: paths.live, model: again.model!, notes: [] });
}

describe('what the art director receives', () => {
  it('the owner’s taste rules in the app text and the owner’s picture as a picture', async () => {
    const png = await sharp({ create: { width: 40, height: 80, channels: 3, background: '#aa3311' } }).png().toBuffer();
    const sent = await artDirectorReads(await folder({ 'home.png': png, 'taste.md': '# Always\n- Photographs of real bread.\n# Never\n- Confetti.\n' }));
    const text = sent.system.join('\n');
    expect(text).toMatch(/must hold: .*Photographs of real bread\./);
    expect(text).toMatch(/must not: .*Confetti\./);
    expect(text).not.toContain('An emoji used as an icon.');
    expect(sent.pictures).toHaveLength(1);
  });
  it('the default rules when the owner gave none', async () => {
    const rules = await readFile(join(HARNESS_ROOT, 'inputs', 'taste.txt'), 'utf8');
    const sent = await artDirectorReads();
    expect(rules).toContain('- An emoji used as an icon.');
    expect(sent.system.join('\n')).toMatch(/must not: .*An emoji used as an icon\./);
    expect(sent.pictures).toEqual([]);
  });
});

it('`build --inputs <folder>` hands the folder, as a full path, to phase 0', async () => {
  const asked: IntakeRequest[] = [];
  const paths = buildPaths(join(temp, 'builds'), 'box-by-box');
  const ctx = {
    out: () => {}, err: () => {}, env: {}, buildsDir: join(temp, 'builds'),
    compose: async () => ({
      paths, config, state: { hasBuild: () => false }, close: async () => {},
      intake: async (o: IntakeRequest) => {
        asked.push(o);
        return { model: null, bookHash: '', report: { result: 'blocked', blockers: [], questions: [], warnings: [], info: [], not_built: [], guessed: [], estimate: { cost_micro_usd: 0, minutes: 0, note: '' } } };
      },
    }) as unknown as Harness,
  } as unknown as CliContext;
  expect(await run(['build', BOX, '--inputs', 'my-things'], ctx)).toBe(2);
  expect(await run(['build', BOX], ctx)).toBe(2);
  expect(asked.map((a) => a.inputsDir)).toEqual([resolve('my-things'), undefined]);
  expect(await run(['check', BOX, '--inputs', 'x'], ctx)).toBe(5); // only build takes it
});
