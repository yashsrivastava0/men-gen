/**
 * Puts the reference app together: the template, what code writes from the model, and the hand-written half in `app/`.
 * The hand-written files end in `.txt`, so that the harness's own type check and test run leave them alone; the ending goes here.
 * Use: node tests/fixtures/reference-app/assemble.ts <empty target folder>
 */
import { cp, mkdir, readdir, readFile, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AppModel, Generators, ScreenModel } from '../../../src/contracts/index.ts';

const here = dirname(fileURLToPath(import.meta.url));
const template = resolve(here, '../../../template');
const LEFT_OUT = new Set(['node_modules', '.out', '.expo', 'dist']);

export async function loadReferenceModel(): Promise<AppModel> {
  const app = JSON.parse(await readFile(join(here, 'model/app.json'), 'utf8')) as Omit<AppModel, 'screens'>;
  const screens: Record<string, ScreenModel> = {};
  for (const name of (await readdir(join(here, 'model/screens'))).sort()) {
    const screen = JSON.parse(await readFile(join(here, 'model/screens', name), 'utf8')) as ScreenModel;
    screens[screen.id] = screen;
  }
  return { ...app, screens };
}

async function filesOf(folder: string): Promise<string[]> {
  const found = await readdir(folder, { recursive: true, withFileTypes: true });
  return found.filter((entry) => entry.isFile() && entry.name !== '.DS_Store').map((entry) => relative(folder, join(entry.parentPath, entry.name))).sort();
}

/** The target must be empty or absent: nothing of an older try may help this one. */
export async function assemble(target: string, generators: Generators): Promise<{ target: string; written: number; seeded: string[] }> {
  await mkdir(target, { recursive: true });
  if ((await readdir(target)).length > 0) throw new Error(`error not_empty: ${target} holds files already. Give an empty folder.`);
  await cp(template, target, { recursive: true, filter: (from) => !LEFT_OUT.has(relative(template, from).split('/')[0] ?? '') });
  await symlink(join(template, 'node_modules'), join(target, 'node_modules'));
  const model = await loadReferenceModel();
  await generators.generate(model, target);
  const own = await filesOf(join(here, 'app'));
  for (const file of own) {
    const to = join(target, file.replace(/\.txt$/, ''));
    await mkdir(dirname(to), { recursive: true });
    await writeFile(to, await readFile(join(here, 'app', file)));
  }
  // Seeds come last and only where nothing is: whatever is listed here is a stub the hand-written half forgot.
  const seeded = await generators.seed(model, target);
  return { target, written: own.length, seeded };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2];
  if (!target) throw new Error('error no_target: give an empty folder, for example: node tests/fixtures/reference-app/assemble.ts /tmp/reference');
  const { createGenerators } = await import('../../../src/generators/index.ts');
  console.log(JSON.stringify(await assemble(resolve(target), createGenerators()), null, 2));
}
