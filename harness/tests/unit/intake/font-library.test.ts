/**
 * A look's font has a real file in the app, under an open licence, without the owner giving one (START-HERE item 7a). The
 * files stay out of git: harness/fonts/catalogue.json names them inside npm packages that harness/package.json pins.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AppModel } from '../../../src/contracts/index.ts';
import { buildPaths, HARNESS_ROOT, sha256 } from '../../../src/core/index.ts';
import { createGenerators } from '../../../src/generators/index.ts';
import { runIntake, shippedFonts, thisMachine } from '../../../src/intake/index.ts';
import { config, machine } from './fakes.ts';

const OUT = resolve(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-25');
const BOOKS = {
  'Box by Box': { dir: join(OUT, 'run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book'), families: ['Stardos Stencil', 'Zen Maru Gothic', 'Zilla Slab'] },
  'Morning Bread': { dir: join(OUT, 'run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book'), families: ['Commissioner', 'Young Serif'] },
};
const FONTS = join(HARNESS_ROOT, 'fonts');
interface Catalogue { families: { family: string; licence: string; notice: string; from: string; files: { weight: number; file: string; sha256: string }[] }[] }
const catalogue = async () => JSON.parse(await readFile(join(FONTS, 'catalogue.json'), 'utf8')) as Catalogue;
const packageOf = (from: string) => from.slice(0, from.lastIndexOf('@'));

let temp = '';
beforeAll(async () => { temp = await mkdtemp(join(tmpdir(), 'font-library-')); });
afterAll(() => rm(temp, { recursive: true, force: true }));

/** A computer where all is there, with the fonts this harness really ships. */
const installed = { ...machine, fontLibrary: thisMachine.fontLibrary };
let apps = 0;
async function intake(bookDir: string, inputsDir?: string, on: typeof installed = installed) {
  const paths = buildPaths(temp, `app-${apps += 1}`);
  const result = await runIntake({
    bookDir, paths, config, answers: { country: null, currency: null }, allowUnverifiedHash: true,
    ...(inputsDir ? { inputsDir } : {}),
  }, on);
  const fonts = result.report.warnings.find((w) => w.say.startsWith('Some fonts'))?.places ?? [];
  return { model: result.model!, fonts, build: resolve(paths.inputs, '..') };
}
/** The app stands beside the build's inputs, as `live/` does: that is where the owner's files are looked for. */
async function generated(model: AppModel, build: string, generators = createGenerators()) {
  const dir = join(build, `live-${apps += 1}`);
  await generators.generate(model, dir);
  const read = (path: string) => readFile(join(dir, path), 'utf8');
  const assets = JSON.parse(await read('shared/generated/assets/catalogue.json')) as { id: string; kind: string; title: string; licence: string; source: string; file: string }[];
  return { dir, generators, read, fonts: assets.filter((a) => a.kind === 'font') };
}

describe('the harness ships font files', () => {
  it('every file named is in its pinned package, unchanged, with its open licence notice; none is in git here', async () => {
    const { families } = await catalogue();
    const { dependencies } = JSON.parse(await readFile(join(HARNESS_ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
    for (const family of families) {
      expect(family.licence).toBe('OFL-1.1');
      expect(family.from).toBe(`${packageOf(family.from)}@${dependencies[packageOf(family.from)]}`);
      expect(dependencies[packageOf(family.from)]).toMatch(/^\d+\.\d+\.\d+$/); // exact, no range
      const home = join(HARNESS_ROOT, 'node_modules', packageOf(family.from));
      expect(await readFile(join(home, family.notice), 'utf8')).toContain('SIL Open Font License');
      for (const file of family.files) expect(sha256(await readFile(join(home, file.file))), file.file).toBe(file.sha256);
    }
    const inGit = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '.'], { cwd: FONTS, encoding: 'utf8' });
    expect(inGit.trim().split('\n').sort()).toEqual(['.gitignore', 'catalogue.json']);
  });

  it.each(Object.entries(BOOKS))('%s: no font of its look is left to the phone letters', async (_name, book) => {
    const { model, fonts, build } = await intake(book.dir);
    expect(fonts).toEqual([]);
    const app = await generated(model, build);
    expect(await app.read('shared/generated/look.ts')).toContain('missingFonts: Record<string, string[]> = {}');
    const look = await app.read('frontend/theme/values.ts');
    expect(look).not.toContain('family: "System"');
    for (const family of book.families) {
      const own = app.fonts.filter((f) => f.title.startsWith(`${family} w`));
      expect(own.length, family).toBeGreaterThan(0);
      for (const font of own) {
        expect(font.licence).toBe('OFL-1.1');
        expect(look).toContain(`family: "${font.title}"`); // the title the shell loads the file by
        expect(existsSync(join(app.dir, 'shared/generated/assets', font.file))).toBe(true);
        const slug = packageOf(font.source).split('/')[1]!;
        expect(await app.read(`shared/generated/assets/licences/${slug}.OFL.txt`)).toContain('SIL Open Font License');
      }
    }
    expect((await app.generators.verify(model, app.dir)).same).toBe(true);
  });

  it('each role gets the file of its weight, and the browser does not make a bold file bolder', async () => {
    const { model, build } = await intake(BOOKS['Morning Bread'].dir);
    const app = await generated(model, build);
    const look = await app.read('frontend/theme/values.ts');
    expect(look).toMatch(/body: \{ family: "Commissioner w400"/);
    expect(look).toMatch(/small: \{ family: "Commissioner w500"/);
    expect(look).toMatch(/label: \{ family: "Commissioner w700"/);
    expect(await app.read('global.css')).toContain('font-synthesis-weight: none');
    const bytes = await readFile(join(app.dir, 'shared/generated/assets', app.fonts.find((f) => f.title === 'Commissioner w700')!.file));
    expect(sha256(bytes)).toBe((await catalogue()).families.find((f) => f.family === 'Commissioner')!.files.find((f) => f.weight === 700)!.sha256);
  });

  it('a family set later, by the art director or a wish, is drawn too; a weight the library lacks takes the nearest one', async () => {
    const { model, build } = await intake(BOOKS['Morning Bread'].dir);
    model.look.fonts = [{ role: 'body', family: 'zilla slab', points: 17, weight: 300, line_height: 1.4, note: '' },
      { role: 'title', family: 'Young Serif', points: 24, weight: 700, line_height: 1.2, note: '' }];
    const app = await generated(model, build);
    expect(app.fonts.map((f) => f.title).sort()).toEqual(['Young Serif w400', 'Zilla Slab w400']);
  });

  it('a file the owner gives for a family is used instead of the library one', async () => {
    const own = await mkdtemp(join(temp, 'own-'));
    await writeFile(join(own, 'y.ttf'), 'the owner’s letters');
    await writeFile(join(own, 'manifest.json'), JSON.stringify([{ id: 'ast_own', file: 'y.ttf', kind: 'font', title: 'Young Serif', licence: 'own work', may_ship: 'yes' }]));
    const { model, fonts, build } = await intake(BOOKS['Morning Bread'].dir, own);
    expect(fonts).toEqual([]);
    const app = await generated(model, build);
    expect(app.fonts.filter((f) => f.title.startsWith('Young Serif')).map((f) => f.title)).toEqual(['Young Serif']);
    expect(await app.read('frontend/theme/values.ts')).toContain('family: "Young Serif"');
  });

  it('a package that is not installed is said plainly, and the app is still made', async () => {
    const none = await mkdtemp(join(temp, 'no-packages-'));
    const { model, fonts, build } = await intake(BOOKS['Morning Bread'].dir, undefined, { ...machine, fontLibrary: () => shippedFonts(none) });
    expect([...fonts].sort()).toEqual(BOOKS['Morning Bread'].families.map((family) =>
      `${family}: the package @expo-google-fonts/${family.toLowerCase().replace(' ', '-')} is not installed (run pnpm install in harness/)`));
    const app = await generated(model, build, createGenerators(FONTS, none));
    expect(app.fonts).toEqual([]);
    expect(await app.read('shared/generated/look.ts')).toContain('"Young Serif"');
    expect((await app.generators.verify(model, app.dir)).same).toBe(true);
  });

  it('a family nobody has a file of gets a shipped stand-in, and that is said', async () => {
    const { model, build } = await intake(BOOKS['Morning Bread'].dir);
    model.look.fonts = [{ role: 'display', family: 'Georgia', points: 28, weight: 700, line_height: 1.2, note: '' },
      { role: 'body', family: 'Montserrat', points: 17, weight: 400, line_height: 1.4, note: '' },
      { role: 'label', family: 'system-ui', points: 14, weight: 600, line_height: 1.3, note: '' }];
    const app = await generated(model, build);
    expect(app.fonts.map((f) => f.title).sort()).toEqual(['Inter w400', 'Playfair Display w700']);
    const look = await app.read('shared/generated/look.ts');
    expect(look).toContain('// "Georgia" is not shipped: "Playfair Display" stands in.');
    expect(look).toContain('// "Montserrat" is not shipped: "Inter" stands in.');
    expect(look).not.toContain('No file for');
    expect(look).toContain('missingFonts: Record<string, string[]> = {}');
    expect(model.look.fonts[0]!.family).toBe('Georgia'); // the model keeps the name the book gave
    expect((await app.generators.verify(model, app.dir)).same).toBe(true);
  });
});
