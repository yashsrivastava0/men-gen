/** A GENERATED app must still type-check once a worker has written into it: the real template, the real TypeScript. */
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeSkeleton, type SkeletonResult } from '../../../scripts/skeleton.ts';
import { rules } from '../../../src/compose/practice/rules.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { createGenerators } from '../../../src/generators/index.ts';

const BOOK = join(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book');

let temp = '';
let made: SkeletonResult;

async function put(path: string, text: string): Promise<void> {
  await mkdir(dirname(join(made.appDir, path)), { recursive: true });
  await writeFile(join(made.appDir, path), text);
}

/** The `error TS` lines of the app's own tsconfig. */
const typeErrors = (): Promise<string[]> => new Promise((done, fail) => {
  execFile(join(made.appDir, 'node_modules/.bin/tsc'), ['--noEmit', '-p', '.'], { cwd: made.appDir, maxBuffer: 1 << 24 }, (error, stdout) => {
    const lines = stdout.split('\n').filter((line) => line.includes('error TS'));
    if (error && !lines.length) fail(error);
    else done(lines);
  });
});

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'types-')));
  made = await makeSkeleton(BOOK, join(temp, 'live'));
}, 180_000);
afterAll(async () => { await rm(temp, { recursive: true, force: true }); });

describe('a generated app type-checks', () => {
  it('once the rules worker has written shared/rules', { timeout: 120_000 }, async () => {
    for (const file of rules(made.model).files) await put(file.path, file.content);
    expect(await typeErrors()).toEqual([]);
  });

  it('when a screen says a plural word by its plain key, and the count is asked for', { timeout: 120_000 }, async () => {
    const word = (text: string, placeholders: string[]) => ({ text, at: '', placeholders, by: 'book' });
    Object.assign(made.model.words[made.model.app.languages[0]!]!, {
      'things.count.one': word('1 thing', []), 'things.count.other': word('{count} things', ['count']),
      'things.left.one': word('{name}: one left', ['name']), 'things.left.other': word('{name}: {count} left', ['name', 'count']),
    });
    await createGenerators().generate(made.model, made.appDir);
    await put('frontend/screens/plural.ts', [
      "import { say } from '@runtime';",
      "export const a: string = say('things.count', { count: 2 });",
      "export const b: string = say('things.left', { count: 1, name: 'Anna' });",
      '// @ts-expect-error a plural word needs its count',
      "export const c: string = say('things.count');",
      '// @ts-expect-error and every value of its forms',
      "export const d: string = say('things.left', { count: 3 });",
      '',
    ].join('\n'));
    expect(await typeErrors()).toEqual([]);
  });
});
