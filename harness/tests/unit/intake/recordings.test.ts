/**
 * A screen recording the owner gives as a reference is seen by the workers as a few frames (START-HERE M10). The cutter is
 * replaced in most tests; one cuts a real H.264 file (fixtures/six-colours.mp4: one colour for each of six seconds).
 */
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { createContext } from '../../../src/context/index.ts';
import type { HarnessConfig, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths } from '../../../src/core/index.ts';
import type { CutFrames } from '../../../src/intake/frames.ts';
import { readInputs } from '../../../src/intake/inputs.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { sampleModel } from './samples.ts';

const MAX = 20_000_000;
const FILM = join(import.meta.dirname, 'fixtures/six-colours.mp4');
const picture = () => sharp({ create: { width: 8, height: 8, channels: 3, background: '#336699' } }).jpeg().toBuffer();

async function folder(files: Record<string, Buffer | string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'recordings-'));
  for (const [name, content] of Object.entries(files)) {
    await mkdir(join(dir, name, '..'), { recursive: true });
    await writeFile(join(dir, name), content);
  }
  return dir;
}
const fake: CutFrames = async (_film, to, count) => {
  for (let n = 1; n <= count; n += 1) await writeFile(`${to}${n}.jpg`, await picture());
  return count;
};
const item = (read: Awaited<ReturnType<typeof readInputs>>, id: string) => read.items.find((i) => i.id === id);
const FOUR = [1, 2, 3, 4].map((n) => `recording-frames/taps.mov.${n}.jpg`);

describe('a screen recording among the owner’s files', () => {
  it('is cut into frames, which are the reference pictures; the recording itself is not copied', async () => {
    const defaults = await folder({ 'standard.png': 'a default picture' });
    const from = await folder({ 'taps.mov': Buffer.alloc(30_000_000) }); // larger than a file that goes into an app
    const to = await folder({});
    const read = await readInputs(from, to, MAX, defaults, fake);
    expect(read.pictures).toEqual(FOUR); // and no default picture beside them
    expect((await readdir(to)).sort()).toEqual(['files.json', 'recording-frames']);
    expect(item(read, 'recordings')).toMatchObject({ verdict: 'pass' });
    expect(item(read, 'inputs')!.say).toContain('Reference pictures: 0 of yours, 0 default. Frames of your screen recordings: 4.');
    // after a restart only the copy is there: the frames stay
    expect((await readInputs(to, to, MAX, defaults, fake)).pictures).toEqual(FOUR);
    // and a folder that no longer holds the recording takes them away
    expect((await readInputs(await folder({}), to, MAX, defaults, fake)).pictures).toEqual(['standard.png']);
  });

  it('that cannot be read is named with the reason, and the default pictures are used', async () => {
    const defaults = await folder({ 'standard.png': 'a default picture' });
    const from = await folder({ 'a.mp4': 'no film' });
    const read = await readInputs(from, await folder({}), MAX, defaults, async () => { throw new Error('there is no film in it'); });
    expect(item(read, 'recordings')).toMatchObject({ level: 'warn', verdict: 'fail', places: ['a.mp4: there is no film in it'] });
    expect(read.pictures).toEqual(['standard.png']);
    expect((await readInputs(await folder({}), await folder({}), MAX, defaults, fake)).items.map((i) => i.id)).toEqual(['inputs', 'assets']);
  });

  it('is seen by the art director even among many screenshots, and said to be a recording', async () => {
    const paths = buildPaths(await mkdtemp(join(tmpdir(), 'seen-')), 'app');
    await mkdir(join(paths.inputs, 'recording-frames'), { recursive: true });
    for (let i = 1; i <= 8; i += 1) await writeFile(join(paths.inputs, `shot-${i}.png`), await picture());
    for (const name of FOUR) await writeFile(join(paths.inputs, name), await picture());
    const config = { settings: { pictures: { max: 12, max_side_px: 1568 } } } as HarnessConfig;
    const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
    const task = { id: 'tsk_1', role: 'art-director', phase: '2a', title: 'Choosing the look', screen: null, screens: [], group: null, area: null, lease: [], tries: {}, brief: {}, change: null } as unknown as TaskRecord;
    const built = await context.build(task, { appDir: paths.live, model: await sampleModel('box-by-box'), notes: [] });
    expect(built.pictures).toHaveLength(6);
    expect(built.group).toContain('The last 3 pictures are frames of a screen recording');
  });

  const swift = process.platform === 'darwin' && ['/Library/Developer/CommandLineTools', '/Applications/Xcode.app'].some(existsSync);
  it.runIf(swift)('of a real H.264 file gives frames from along the whole of it', { timeout: 200_000 }, async () => {
    const from = await folder({ 'six.mp4': await readFile(FILM) });
    const to = await folder({});
    const read = await readInputs(from, to, MAX, await folder({}));
    expect(read.pictures).toEqual([1, 2, 3, 4].map((n) => `recording-frames/six.mp4.${n}.jpg`));
    const colours = await Promise.all(read.pictures.map(async (f) => {
      const { data, info } = await sharp(join(to, f)).raw().toBuffer({ resolveWithObject: true });
      expect([info.width, info.height]).toEqual([320, 640]);
      return [...data.subarray(0, 3)].map((v) => (v > 128 ? 1 : 0)).join('');
    }));
    expect(colours).toEqual(['100', '001', '110', '101']); // red, blue, yellow, magenta
  });
});
