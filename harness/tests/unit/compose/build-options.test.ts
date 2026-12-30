import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appFolderName, buildOptions, freeName, slugOf } from '../../../src/compose/build-options.ts';
import { late } from '../../../src/compose/late.ts';

let dir = '';
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'compose-')); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

async function book(name: string): Promise<string> {
  await mkdir(join(dir, 'run', 'book'), { recursive: true });
  await writeFile(join(dir, 'run', 'book', 'records.json'), JSON.stringify({ meta: { name } }));
  return join(dir, 'run');
}

describe('the folder name of a build (design 2.14)', () => {
  it('comes from the app name, without accents and signs', () => {
    expect(slugOf('Box by Box')).toBe('box-by-box');
    expect(slugOf('  Café & Co. ')).toBe('cafe-co');
    expect(slugOf('パン屋')).toBe('');
  });
  it('takes the next free number, ignoring case like the Mac disk', () => {
    expect(freeName('bakery', ['Bakery', 'bakery-2'])).toBe('bakery-3');
  });
  it('reads the name from the run folder or its book folder', async () => {
    const run = await book('Two Words');
    await mkdir(join(dir, 'builds', 'two-words', 'live'), { recursive: true });
    expect((await buildOptions(join(dir, 'builds'), run)).app).toBe('two-words-2');
    expect((await buildOptions(join(dir, 'builds'), join(run, 'book'))).name).toBe('Two Words');
  });
  it('uses the folder of a refused book again', async () => {
    await mkdir(join(dir, 'builds', 'two-words', 'state'), { recursive: true });
    expect((await buildOptions(join(dir, 'builds'), await book('Two Words'))).app).toBe('two-words');
  });
  it('gives a name with no Latin letters the build ID', async () => {
    expect((await buildOptions(join(dir, 'builds'), await book('パン屋'))).app).toMatch(/^bld-[0-9a-z]{26}$/);
  });
  it('refuses a name that is taken, and one that leaves the builds folder', async () => {
    const run = await book('A');
    await mkdir(join(dir, 'builds', 'mine', 'live'), { recursive: true });
    await expect(buildOptions(join(dir, 'builds'), run, 'mine')).rejects.toThrow('exists');
    expect(() => appFolderName('../out')).toThrow('folder name');
  });
});

describe('a part that is made later', () => {
  it('fails in plain words before bind and answers with the real part after', () => {
    class Real { private n = 7; value(): number { return this.n; } }
    const holder = late<Real>('gate');
    const { part } = holder;
    expect(() => part.value()).toThrow('"gate" was used before it was made');
    holder.bind(new Real());
    expect(part.value()).toBe(7);
  });
});
