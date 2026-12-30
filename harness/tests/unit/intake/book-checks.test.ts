/** Agent 3's checking report beside the book (B21) and the fonts of the look with their licences (B24). */
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildPaths } from '../../../src/core/index.ts';
import { runIntake } from '../../../src/intake/index.ts';
import { config, machine } from './fakes.ts';

const BOX = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');
const FONTS = ['Zen Maru Gothic', 'Zilla Slab', 'Stardos Stencil']; // the chosen look of Box by Box

let temp = '';
beforeAll(async () => { temp = await mkdtemp(join(tmpdir(), 'book-checks-')); });
afterAll(() => rm(temp, { recursive: true, force: true }));

let apps = 0;
const run = (bookDir: string, inputsDir?: string) => runIntake({
  bookDir, paths: buildPaths(temp, `app-${apps += 1}`), config, answers: { country: null, currency: null }, allowUnverifiedHash: true,
  ...(inputsDir ? { inputsDir } : {}),
}, machine);

/** A run folder as agent 3 leaves it: book/ and evidence/verify.json beside it. */
async function withReport(text: string): Promise<string> {
  const dir = await mkdtemp(join(temp, 'run-'));
  await cp(BOX, join(dir, 'book'), { recursive: true });
  await mkdir(join(dir, 'evidence'));
  await writeFile(join(dir, 'evidence', 'verify.json'), text);
  return dir;
}
const finding = (severity: string, cls: string, node: string) => ({ id: node, severity, cls, node, field: '', reason: `${node} is unclear`, change: 'say which', code: 'V-01' });
const evidence = (findings: unknown[]) => JSON.stringify({ schema: 'spec.verify.v1', findings, rounds_used: 1 });

describe('the report of the checking step (B21)', () => {
  it('without one the book is unverified: a warning, not a pass', async () => {
    expect((await run(BOX)).report.warnings.find((w) => w.id === 'B21')?.verdict).toBe('did-not-run');
  });
  it('a blocker stops the build, a decision becomes one question, the rest is listed', async () => {
    const dir = await withReport(evidence([finding('blocker', 'B', 'SCR-001'), finding('warning', 'C', 'SCR-002'), finding('warning', 'C', 'SCR-002'),
      finding('warning', 'A', 'SCR-003'), finding('info', 'A', 'SCR-004')]));
    const { report } = await run(dir);
    expect(report.blockers).toMatchObject([{ id: 'B21', places: ['SCR-001: SCR-001 is unclear'] }]);
    expect(report.warnings.find((w) => w.id === 'B21')?.places).toEqual(['SCR-003: SCR-003 is unclear']);
    expect(report.info.find((w) => w.id === 'B21')?.places).toEqual(['SCR-004: SCR-004 is unclear']);
    const asked = report.questions.filter((q) => q.id.startsWith('verify:'));
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ options: ['Build it as the book says'], say: expect.stringContaining('SCR-002 is unclear') });
    expect((await run(dir)).report.questions.find((q) => q.id.startsWith('verify:'))?.id).toBe(asked[0]!.id); // never asked twice
  });
  it('a report with no finding passes', async () => {
    const { report } = await run(await withReport(evidence([])));
    expect(report.info.find((i) => i.id === 'B21')?.verdict).toBe('pass');
  });
  it('a report that cannot be read blocks: it could hide a blocker', async () => {
    for (const text of ['{', JSON.stringify({ schema: 'spec.verify.v9', findings: [] }), evidence([{ node: 'SCR-001' }])]) {
      expect((await run(await withReport(text))).report.blockers).toMatchObject([{ id: 'B21', verdict: 'did-not-run' }]);
    }
  });
});

describe('fonts and their licences (B24)', () => {
  async function fonts(licence: (family: string) => object): Promise<string> {
    const dir = await mkdtemp(join(temp, 'fonts-'));
    await Promise.all(FONTS.map((_f, i) => writeFile(join(dir, `f${i}.ttf`), 'a font')));
    await writeFile(join(dir, 'manifest.json'), JSON.stringify(FONTS.map((title, i) => ({ id: `ast_${i}`, file: `f${i}.ttf`, kind: 'font', title, ...licence(title) }))));
    return dir;
  }
  const missing = (r: Awaited<ReturnType<typeof run>>) => r.report.warnings.find((w) => w.say.startsWith('Some fonts'))?.places ?? [];

  it('lists each family of the chosen look that has no file', async () => {
    expect(missing(await run(BOX))).toEqual(FONTS.map((f) => `${f}: no file of yours that may ship`));
  });
  it('passes when every family is a file that may ship and names its licence', async () => {
    const result = await run(BOX, await fonts(() => ({ may_ship: 'yes', licence: 'SIL OFL 1.1' })));
    expect(missing(result)).toEqual([]);
    expect(Object.values(result.model!.assets).map((a) => a.title).sort()).toEqual([...FONTS].sort());
  });
  it('a font that may not ship, or names no licence, does not reach the app', async () => {
    const result = await run(BOX, await fonts((family) => (family === 'Zilla Slab' ? { may_ship: 'yes' }
      : family === 'Stardos Stencil' ? { may_ship: 'no', licence: 'trial only' } : { may_ship: 'yes', licence: 'SIL OFL 1.1' })));
    expect(Object.values(result.model!.assets).map((a) => a.title)).toEqual(['Zen Maru Gothic']);
    expect(missing(result)).toHaveLength(2);
    expect(result.report.warnings.find((w) => w.id === 'assets')?.places).toEqual(['ast_1 Zilla Slab: a font needs its licence named', 'ast_2 Stardos Stencil: may_ship is no']);
  });
});
