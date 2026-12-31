import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { keepReport } from '../../../src/conductor/effects/skeleton.ts';
import { exists } from '../../../src/core/index.ts';

describe('the report of the checking step (design B21)', () => {
  it('is kept with the plan of the app, from the run folder or its evidence folder; without one nothing is written', async () => {
    const run = await mkdtemp(join(tmpdir(), 'report-'));
    const [book, spec] = [join(run, 'book'), join(run, 'spec')];
    await mkdir(book);
    await mkdir(spec);
    await keepReport(book, spec);
    expect(await exists(join(spec, 'verify.json'))).toBe(false);
    await mkdir(join(run, 'evidence'));
    await writeFile(join(run, 'evidence/verify.json'), '{"findings":[]}');
    await keepReport(book, spec);
    expect(await readFile(join(spec, 'verify.json'), 'utf8')).toBe('{"findings":[]}');
    await rm(run, { recursive: true, force: true });
  });
});
